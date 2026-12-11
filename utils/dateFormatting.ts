/**
 * Date formatting utilities
 * Consolidates date formatting functions used throughout the app
 */

// Lazily instantiated Intl.DateTimeFormat singletons. Creating a new formatter
// per call (what Date.prototype.toLocale*String does internally) is expensive
// on Hermes/Android ICU when rendering long lists.
let dateWithTimeFormatter: Intl.DateTimeFormat | null = null;
let dateCompactFormatter: Intl.DateTimeFormat | null = null;
let dateShortFormatter: Intl.DateTimeFormat | null = null;
let dateLongFormatter: Intl.DateTimeFormat | null = null;
let monthDayFormatter: Intl.DateTimeFormat | null = null;
let multiDayHeaderFormatter: Intl.DateTimeFormat | null = null;

function getDateWithTimeFormatter() {
  return (dateWithTimeFormatter ??= new Intl.DateTimeFormat(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }));
}

function getDateCompactFormatter() {
  return (dateCompactFormatter ??= new Intl.DateTimeFormat(undefined, {
    year: "numeric",
    month: "numeric",
    day: "numeric",
  }));
}

function getDateShortFormatter() {
  return (dateShortFormatter ??= new Intl.DateTimeFormat(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  }));
}

function getDateLongFormatter() {
  return (dateLongFormatter ??= new Intl.DateTimeFormat(undefined, {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  }));
}

function getMonthDayFormatter() {
  return (monthDayFormatter ??= new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
  }));
}

function getMultiDayHeaderFormatter() {
  return (multiDayHeaderFormatter ??= new Intl.DateTimeFormat(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
  }));
}

const multiDayHeaderCache = new Map<string, string>();
const MAX_DATE_CACHE_ENTRIES = 256;

// Cached local YYYY-MM-DD for the current calendar day. Bounds check ensures
// automatic invalidation at midnight and under mocked/shifted clocks.
let cachedDayStartMs = 0;
let cachedDayEndMs = 0;
let cachedTodayString = "";

/**
 * Return today's local date as YYYY-MM-DD, reusing the formatted value for
 * the duration of the current local day.
 */
export function getTodayDateString(): string {
  const nowMs = Date.now();
  if (nowMs >= cachedDayStartMs && nowMs < cachedDayEndMs) {
    return cachedTodayString;
  }
  const now = new Date(nowMs);
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const end = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  cachedDayStartMs = start.getTime();
  cachedDayEndMs = end.getTime();
  cachedTodayString = formatLocalDate(now);
  return cachedTodayString;
}

/**
 * Format a Date to YYYY-MM-DD using local time (not UTC).
 * This avoids off-by-one errors that occur when using toISOString().
 */
export function formatLocalDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * Format a Date to HH:MM using local time
 */
export function formatLocalTime(date: Date): string {
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");
  return `${hours}:${minutes}`;
}

/**
 * Format a Date to YYYY-MM-DD HH:MM using local time
 */
export function formatLocalDateTime(date: Date): string {
  return `${formatLocalDate(date)} ${formatLocalTime(date)}`;
}

/**
 * Format a date string for display.
 * Handles both date-only (YYYY-MM-DD) and datetime strings.
 *
 * @param dateString - Date string in YYYY-MM-DD or YYYY-MM-DDTHH:MM format
 * @param optionsOrCompact - Either boolean for compact mode, or options object
 */
export function formatDateForDisplay(
  dateString: string,
  optionsOrCompact: boolean | { compact?: boolean; includeTime?: boolean } = {},
): string {
  // Support both boolean (legacy) and object (new) parameter styles
  const options =
    typeof optionsOrCompact === "boolean"
      ? { compact: optionsOrCompact }
      : optionsOrCompact;
  const { compact = false, includeTime = true } = options;

  // Check if the string includes time
  const hasTime =
    includeTime && (dateString.includes("T") || dateString.includes(" "));

  if (hasTime) {
    const date = new Date(dateString);
    return getDateWithTimeFormatter().format(date);
  }

  // Parse date-only strings as local time to avoid timezone shift
  const date = new Date(dateString + "T00:00:00");

  if (compact) {
    return getDateCompactFormatter().format(date);
  }

  return getDateShortFormatter().format(date);
}

/**
 * Format a date for long display (with weekday)
 */
export function formatDateLong(dateString: string): string {
  const date = new Date(dateString + "T00:00:00");
  return getDateLongFormatter().format(date);
}

/**
 * Format a date range for display (e.g. "Jun 15 - Jun 21").
 */
export function formatDateRange(startDate: string, endDate: string): string {
  const formatter = getMonthDayFormatter();
  const start = new Date(startDate + "T00:00:00");
  const end = new Date(endDate + "T00:00:00");
  return `${formatter.format(start)} - ${formatter.format(end)}`;
}

/**
 * Format a date for multi-day view section headers (e.g. "Sat, Jun 15").
 */
export function formatMultiDayHeader(dateString: string): string {
  const cached = multiDayHeaderCache.get(dateString);
  if (cached !== undefined) {
    return cached;
  }
  const date = new Date(dateString + "T00:00:00");
  const formatted = getMultiDayHeaderFormatter().format(date);
  if (multiDayHeaderCache.size >= MAX_DATE_CACHE_ENTRIES) {
    multiDayHeaderCache.clear();
  }
  multiDayHeaderCache.set(dateString, formatted);
  return formatted;
}

/**
 * Get the default multi-day range start date based on settings.
 * Start = today - pastDays
 */
export function getDefaultRangeStart(today: Date, pastDays: number): Date {
  const result = new Date(today);
  result.setDate(result.getDate() - pastDays);
  return result;
}

/**
 * Check if a date is in the past (before today)
 */
export function isPastDay(date: Date): boolean {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const compareDate = new Date(date);
  compareDate.setHours(0, 0, 0, 0);
  return compareDate < today;
}

/**
 * Check if a date is today
 */
export function isToday(date: Date): boolean {
  const today = new Date();
  return (
    date.getFullYear() === today.getFullYear() &&
    date.getMonth() === today.getMonth() &&
    date.getDate() === today.getDate()
  );
}

/**
 * Mirror of org-mode's `org-extend-today-until`: until this hour (local), the
 * day still counts as the previous one, so a task finished at 1am lands on the
 * day the user thinks of as "today". 0 disables the shift.
 *
 * Returns the time a completion with no explicit date should be recorded at:
 * `now` outside the extended window, otherwise the end of the previous day.
 */
export function completionTimeForDayBoundary(
  now: Date,
  extendTodayUntilHour: number,
): Date {
  if (extendTodayUntilHour <= 0 || now.getHours() >= extendTodayUntilHour) {
    return now;
  }
  const shifted = new Date(now);
  shifted.setDate(shifted.getDate() - 1);
  shifted.setHours(23, 59, 0, 0);
  return shifted;
}
