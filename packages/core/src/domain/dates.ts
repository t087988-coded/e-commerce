/* Date helpers that work in local time, so nothing drifts across time zones. */

const pad = (n: number) => String(n).padStart(2, "0");

/** "YYYY-MM-DD" for a Date, in local time. */
export function toDateKey(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** "YYYY-MM" for a Date, in local time. */
export function toMonthKey(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
}

/** Moves a "YYYY-MM" key by `delta` months. */
export function shiftMonth(monthKey: string, delta: number): string {
  const [y, m] = monthKey.split("-").map(Number);
  return toMonthKey(new Date(y, m - 1 + delta, 1));
}

/** Parses "YYYY-MM-DD" or "YYYY-MM" into a local Date. */
export function parseDateKey(key: string): Date {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d ?? 1);
}

export function daysInMonth(monthKey: string): number {
  const [y, m] = monthKey.split("-").map(Number);
  return new Date(y, m, 0).getDate();
}

/** Newest first; ties broken by creation time, newest first. */
export function byNewest<T extends { date: string; createdAt: number }>(a: T, b: T): number {
  if (a.date === b.date) return b.createdAt - a.createdAt;
  return a.date < b.date ? 1 : -1;
}
