import { CURRENCY } from "./constants";
import { parseDateKey } from "./dates";

const moneyFormatter = new Intl.NumberFormat("en-US", { style: "currency", currency: CURRENCY });

/** Formats an amount in KWD, e.g. "KWD 12.500". */
export function formatMoney(n: number): string {
  return moneyFormatter.format(n);
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

const monthYear = new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric" });
const monthOnly = new Intl.DateTimeFormat("en-US", { month: "long" });
const weekdayDay = new Intl.DateTimeFormat("en-US", { weekday: "short", month: "short", day: "numeric" });
const dayMonth = new Intl.DateTimeFormat("en-US", { day: "numeric", month: "short" });
const fullDate = new Intl.DateTimeFormat("en-US", { day: "numeric", month: "short", year: "numeric" });

/** "December 2026" */
export const formatMonth = (monthKey: string) => monthYear.format(parseDateKey(monthKey));
/** "December" */
export const formatMonthName = (monthKey: string) => monthOnly.format(parseDateKey(monthKey));
/** "Sun, Dec 20" */
export const formatDayHeading = (dateKey: string) => weekdayDay.format(parseDateKey(dateKey));
/** "20 Dec" */
export const formatShortDate = (dateKey: string) => dayMonth.format(parseDateKey(dateKey));
/** "20 Dec 2026", from a timestamp */
export const formatTimestamp = (ms: number) => fullDate.format(ms);

export function plural(n: number, one: string, many = `${one}s`): string {
  return `${n} ${n === 1 ? one : many}`;
}
