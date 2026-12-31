/**
 * Preferences Context
 * Loads the member's saved preferences (theme, language, timezone, date format)
 * after authentication and applies them across the app.
 */

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useAuth } from "./authContext";
import { useThemeMode } from "./themeContext";
import {
  settingsService,
  type PreferenceSettings,
  type UserSettings,
} from "@/modules/settings/services/settingsService";
import { setFormatPreferences } from "@/utils/preferences";

export const DEFAULT_PREFERENCES: PreferenceSettings = {
  theme: "system",
  language: "en",
  timezone: "UTC",
  dateFormat: "DD/MM/YYYY",
};

const resolveThemeMode = (theme: PreferenceSettings["theme"]): "light" | "dark" => {
  if (theme !== "system") return theme;
  return globalThis.matchMedia?.("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
};

interface PreferencesContextType {
  preferences: PreferenceSettings;
  /** Optimistically update local preferences (e.g. after saving settings). */
  updatePreferences: (partial: Partial<PreferenceSettings>) => void;
  /** Apply the preferences returned by the settings API. */
  applySettings: (settings: UserSettings) => void;
  refreshPreferences: () => Promise<void>;
}

const PreferencesContext = createContext<PreferencesContextType | undefined>(
  undefined,
);

export const PreferencesProvider = ({ children }: { children: ReactNode }) => {
  const { isAuthenticated, isInitializing } = useAuth();
  const { setMode } = useThemeMode();
  const [preferences, setPreferences] = useState<PreferenceSettings>(
    DEFAULT_PREFERENCES,
  );

  const updatePreferences = useCallback(
    (partial: Partial<PreferenceSettings>) => {
      setPreferences((prev) => ({ ...prev, ...partial }));
    },
    [],
  );

  const applySettings = useCallback((settings: UserSettings) => {
    if (settings?.preferences) {
      setPreferences({ ...DEFAULT_PREFERENCES, ...settings.preferences });
    }
  }, []);

  const refreshPreferences = useCallback(async () => {
    const response = await settingsService.getSettings();
    if (response?.settings?.preferences) {
      setPreferences({ ...DEFAULT_PREFERENCES, ...response.settings.preferences });
    }
  }, []);

  // Fetch preferences once the user is authenticated; reset on logout.
  useEffect(() => {
    if (isInitializing) return;
    if (!isAuthenticated) {
      setPreferences(DEFAULT_PREFERENCES);
      return;
    }
    refreshPreferences().catch(() => {
      /* non-fatal: keep defaults if settings cannot be loaded */
    });
  }, [isAuthenticated, isInitializing, refreshPreferences]);

  // Push formatting preferences into the non-React date helpers, set <html lang>
  // and sync the saved theme choice with the theme provider.
  useEffect(() => {
    setFormatPreferences({
      language: preferences.language,
      timezone: preferences.timezone,
      dateFormat: preferences.dateFormat,
    });
    if (typeof document !== "undefined") {
      document.documentElement.lang = preferences.language || "en";
    }
  }, [preferences.language, preferences.timezone, preferences.dateFormat]);

  // Apply the saved theme only while a member is signed in; signed-out pages
  // keep the locally remembered theme choice.
  useEffect(() => {
    if (isInitializing || !isAuthenticated) return;
    setMode(resolveThemeMode(preferences.theme));
  }, [preferences.theme, isAuthenticated, isInitializing, setMode]);

  const value = useMemo<PreferencesContextType>(
    () => ({
      preferences,
      updatePreferences,
      applySettings,
      refreshPreferences,
    }),
    [preferences, updatePreferences, applySettings, refreshPreferences],
  );

  return (
    <PreferencesContext.Provider value={value}>
      {children}
    </PreferencesContext.Provider>
  );
};

export const usePreferences = (): PreferencesContextType => {
  const context = useContext(PreferencesContext);
  if (context === undefined) {
    throw new Error("usePreferences must be used within a PreferencesProvider");
  }
  return context;
};
