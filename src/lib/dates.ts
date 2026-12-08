import type { Weekday } from "./types";

export const WEEKDAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/** Saturday-first, matching how the user describes their training week. */
export const WEEK_ORDER: Weekday[] = [6, 0, 1, 2, 3, 4, 5];

/** Local calendar date as YYYY-MM-DD (not UTC, so late-night sessions stay on the right day). */
export function toISODate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** The date of the given weekday within the Saturday-starting week that contains `from`. */
export function dateForWeekday(weekday: Weekday, from: Date = new Date()): Date {
  const offsetFromSaturday = (from.getDay() + 1) % 7;
  const saturday = new Date(from.getFullYear(), from.getMonth(), from.getDate() - offsetFromSaturday);
  const target = (weekday + 1) % 7;
  return new Date(saturday.getFullYear(), saturday.getMonth(), saturday.getDate() + target);
}

export function addDays(date: Date, n: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + n);
}

/** Parse a local YYYY-MM-DD date (no UTC shift). */
export function fromISODate(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
}

/** The Saturday that starts the training week containing `from`. */
export function weekStart(from: Date): Date {
  return dateForWeekday(6, from);
}

/** Whole weeks between the weeks containing `a` and `b` (positive when `a` is later). */
export function weeksBetween(a: Date, b: Date): number {
  const sa = weekStart(a);
  const sb = weekStart(b);
  const days = (Date.UTC(sa.getFullYear(), sa.getMonth(), sa.getDate()) - Date.UTC(sb.getFullYear(), sb.getMonth(), sb.getDate())) / 864e5;
  return Math.round(days / 7);
}

const SHORT = { day: "numeric", month: "short" } as const;

/** "31 Oct – 6 Nov" for the week starting on `start`. */
export function formatWeekRange(start: Date, locale?: string): string {
  const end = addDays(start, 6);
  return `${start.toLocaleDateString(locale, SHORT)} – ${end.toLocaleDateString(locale, SHORT)}`;
}

/** "This week", "Last week" or the date range. */
export function weekLabel(offset: number, start: Date, locale?: string): string {
  if (offset === 0) return "This week";
  if (offset === -1) return "Last week";
  return formatWeekRange(start, locale);
}
