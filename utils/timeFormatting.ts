/**
 * Time formatting utilities
 * Consolidates functions for formatting times and relative time displays
 */

/**
 * Format an hour number to 12-hour display format (e.g., "9 AM", "12 PM")
 */
export function formatHour(hour: number): string {
  if (hour === 0 || hour === 24) return "12 AM";
  const period = hour >= 12 ? "PM" : "AM";
  const displayHour = hour > 12 ? hour - 12 : hour;
  return `${displayHour} ${period}`;
}

/**
 * Format hours and minutes to 12-hour display format (e.g., "9:30 AM")
 */
export function formatTime(hours: number, minutes: number): string {
  const period = hours >= 12 ? "PM" : "AM";
  const displayHour = hours === 0 ? 12 : hours > 12 ? hours - 12 : hours;
  const displayMinutes = minutes.toString().padStart(2, "0");
  return `${displayHour}:${displayMinutes} ${period}`;
}

let shortDateTimeFormatter: Intl.DateTimeFormat | null = null;
let shortDateFormatter: Intl.DateTimeFormat | null = null;
let timeOnlyFormatter: Intl.DateTimeFormat | null = null;

function getShortDateTimeFormatter() {
  return (shortDateTimeFormatter ??= new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }));
}

function getShortDateFormatter() {
  return (shortDateFormatter ??= new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
  }));
}

function getTimeOnlyFormatter() {
  return (timeOnlyFormatter ??= new Intl.DateTimeFormat(undefined, {
    hour: "2-digit",
    minute: "2-digit",
  }));
}

const timestampShortCache = new Map<string, string>();
const MAX_TIMESTAMP_CACHE_ENTRIES = 512;

/**
 * Format a Timestamp for display (short format)
 * Shows "Jan 15" for date-only, "Jan 15, 9:30 AM" for datetime
 */
export function formatTimestampShort(ts: {
  date: string;
  time?: string;
}): string {
  const cacheKey = ts.time ? `${ts.date}|${ts.time}` : ts.date;
  const cached = timestampShortCache.get(cacheKey);
  if (cached !== undefined) {
    return cached;
  }

  const hasTime = !!ts.time;
  // Parse as local time to avoid timezone shift
  const dateStr = hasTime ? `${ts.date}T${ts.time}:00` : `${ts.date}T00:00:00`;
  const date = new Date(dateStr);

  const formatted = hasTime
    ? getShortDateTimeFormatter().format(date)
    : getShortDateFormatter().format(date);

  if (timestampShortCache.size >= MAX_TIMESTAMP_CACHE_ENTRIES) {
    timestampShortCache.clear();
  }
  timestampShortCache.set(cacheKey, formatted);
  return formatted;
}

/**
 * Format a completion timestamp for display (time only)
 */
export function formatCompletedAt(dateString: string): string {
  const date = new Date(dateString);
  return getTimeOnlyFormatter().format(date);
}

/**
 * Format relative time (e.g., "in 30 minutes", "in 2 hours")
 */
export function formatTimeUntil(minutes: number): string {
  if (minutes <= 0) return "now";
  if (minutes < 60) return `in ${minutes} minutes`;
  const hours = Math.floor(minutes / 60);
  const remainingMins = minutes % 60;
  if (remainingMins === 0) return `in ${hours} hour${hours > 1 ? "s" : ""}`;
  return `in ${hours}h ${remainingMins}m`;
}

/**
 * Format a Date object for time-only display
 */
export function formatTimeFromDate(date: Date): string {
  return getTimeOnlyFormatter().format(date);
}

/**
 * Format how long ago a past moment was, relative to `now`:
 * "just now" / "N min ago" / "N hr ago" / "N days ago".
 */
export function formatRelativeTime(date: Date, now: Date = new Date()): string {
  const minutes = Math.floor((now.getTime() - date.getTime()) / 60000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hr ago`;
  const days = Math.floor(hours / 24);
  return `${days} day${days === 1 ? "" : "s"} ago`;
}
