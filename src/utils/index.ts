/**
 * Utility Functions
 * Common utility functions used across the application
 */

import {
  formatDate as formatDateWithPreferences,
  formatDateTime as formatDateTimeWithPreferences,
} from './preferences';

/**
 * Formats a date using the member's language, timezone and date format
 * preferences (see contexts/preferencesContext).
 */
export const formatDate = (
  date: Date | string | null | undefined,
): string => formatDateWithPreferences(date);

/**
 * Formats a date and time using the member's preferences
 */
export const formatDateTime = (
  date: Date | string | null | undefined,
): string => formatDateTimeWithPreferences(date);

/**
 * Debounce function to limit function calls
 */
export const debounce = <T extends (...args: unknown[]) => void>(
  func: T,
  wait: number
): ((...args: Parameters<T>) => void) => {
  let timeout: ReturnType<typeof setTimeout> | null = null;

  return (...args: Parameters<T>) => {
    if (timeout) clearTimeout(timeout);
    timeout = setTimeout(() => func(...args), wait);
  };
};

/**
 * Throttle function to limit function calls
 */
export const throttle = <T extends (...args: unknown[]) => void>(
  func: T,
  limit: number
): ((...args: Parameters<T>) => void) => {
  let inThrottle: boolean;

  return (...args: Parameters<T>) => {
    if (!inThrottle) {
      func(...args);
      inThrottle = true;
      setTimeout(() => (inThrottle = false), limit);
    }
  };
};

/**
 * Checks if a value is empty (null, undefined, empty string, empty array, empty object)
 */
export const isEmpty = (value: unknown): boolean => {
  if (value === null || value === undefined) return true;
  if (typeof value === 'string') return value.trim().length === 0;
  if (Array.isArray(value)) return value.length === 0;
  if (typeof value === 'object') return Object.keys(value).length === 0;
  return false;
};

/**
 * Gets nested property value safely
 */
export const getNestedValue = <T = unknown>(
  obj: Record<string, unknown>,
  path: string,
  defaultValue?: T
): T | undefined => {
  const keys = path.split('.');
  let result: unknown = obj;

  for (const key of keys) {
    if (result && typeof result === 'object' && key in result) {
      result = (result as Record<string, unknown>)[key];
    } else {
      return defaultValue;
    }
  }

  return (result as T) ?? defaultValue;
};
