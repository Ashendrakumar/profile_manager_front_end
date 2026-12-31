/**
 * Date/time formatting driven by the member's saved preferences
 * (language, timezone and date format).
 *
 * The API is plain functions so non-React helpers can format dates too; the
 * PreferencesProvider keeps the active values in sync and re-renders consumers
 * that use the `usePreferences` hook.
 */

export type DateFormatPreference =
  | "DD/MM/YYYY"
  | "MM/DD/YYYY"
  | "YYYY-MM-DD";

export interface FormatPreferences {
  language: string;
  timezone: string;
  dateFormat: DateFormatPreference;
}

export const DEFAULT_FORMAT_PREFERENCES: FormatPreferences = {
  language: "en",
  timezone: "UTC",
  dateFormat: "DD/MM/YYYY",
};

let activePreferences: FormatPreferences = { ...DEFAULT_FORMAT_PREFERENCES };

export const setFormatPreferences = (
  prefs?: Partial<FormatPreferences> | null,
): void => {
  activePreferences = {
    ...DEFAULT_FORMAT_PREFERENCES,
    ...(prefs || {}),
  };
};

export const getFormatPreferences = (): FormatPreferences => activePreferences;

const LOCALE_BY_LANGUAGE: Record<string, string> = {
  en: "en-US",
  hi: "hi-IN",
};

export const getLocale = (language: string = activePreferences.language): string => {
  const lang = (language || "en").trim();
  if (LOCALE_BY_LANGUAGE[lang]) return LOCALE_BY_LANGUAGE[lang];
  if (lang.includes("-")) return lang;
  return `${lang}-${lang.toUpperCase()}`;
};

const isValidTimeZone = (timeZone: string): boolean => {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone }).format(new Date());
    return true;
  } catch {
    return false;
  }
};

const getSafeTimeZone = (requested: string): string =>
  requested && isValidTimeZone(requested) ? requested : "UTC";

type ParsedDate = { date: Date; dateOnly: boolean };

const DATE_ONLY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

const parseDate = (value: string | number | Date | null | undefined): ParsedDate | null => {
  if (value === null || value === undefined || value === "") return null;
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : { date: value, dateOnly: false };
  }
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!trimmed) return null;
    if (DATE_ONLY_PATTERN.test(trimmed)) {
      const [year, month, day] = trimmed.split("-").map(Number);
      const date = new Date(Date.UTC(year, month - 1, day));
      return Number.isNaN(date.getTime()) ? null : { date, dateOnly: true };
    }
  }
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : { date, dateOnly: false };
};

const getFormatterOptions = (parsed: ParsedDate) => ({
  locale: getLocale(),
  // Date-only values are calendar dates: keep them anchored in UTC so a
  // timezone offset never shifts them to the previous/next day.
  timeZone: parsed.dateOnly ? "UTC" : getSafeTimeZone(activePreferences.timezone),
});

const partsToRecord = (
  parts: Intl.DateTimeFormatPart[],
): Record<string, string> => {
  const result: Record<string, string> = {};
  for (const part of parts) {
    if (part.type !== "literal") result[part.type] = part.value;
  }
  return result;
};

/**
 * Format a date using the member's date format preference:
 * DD/MM/YYYY, MM/DD/YYYY or YYYY-MM-DD.
 */
export const formatDate = (value: Date | string | number | null | undefined): string => {
  const parsed = parseDate(value);
  if (!parsed) return "";
  const { locale, timeZone } = getFormatterOptions(parsed);
  try {
    const formatter = new Intl.DateTimeFormat(locale, {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      timeZone,
    });
    const parts = partsToRecord(formatter.formatToParts(parsed.date));
    const day = parts.day ?? "";
    const month = parts.month ?? "";
    const year = parts.year ?? "";
    switch (activePreferences.dateFormat) {
      case "MM/DD/YYYY":
        return `${month}/${day}/${year}`;
      case "YYYY-MM-DD":
        return `${year}-${month}-${day}`;
      case "DD/MM/YYYY":
      default:
        return `${day}/${month}/${year}`;
    }
  } catch {
    return "";
  }
};

/**
 * Format a date and time using the member's language, timezone and date format.
 */
export const formatDateTime = (
  value: Date | string | number | null | undefined,
): string => {
  const parsed = parseDate(value);
  if (!parsed) return "";
  const datePart = formatDate(value);
  const { locale, timeZone } = getFormatterOptions(parsed);
  try {
    const timePart = new Intl.DateTimeFormat(locale, {
      hour: "numeric",
      minute: "2-digit",
      timeZone,
    }).format(parsed.date);
    return datePart ? `${datePart}, ${timePart}` : timePart;
  } catch {
    return datePart;
  }
};

/**
 * Compact "Mar 2025" month label used by timeline chips, localised and in the
 * member's timezone.
 */
export const formatMonthYear = (
  value?: string | Date | null,
): string => {
  const parsed = parseDate(value ?? null);
  if (!parsed) return "";
  const { locale, timeZone } = getFormatterOptions(parsed);
  try {
    return new Intl.DateTimeFormat(locale, {
      month: "short",
      year: "numeric",
      timeZone,
    }).format(parsed.date);
  } catch {
    return "";
  }
};
