/*
 * Paid money-coaching consultations: types, the time-slot grid, and how a
 * booking's payment state is shown. Pure functions, no I/O.
 *
 * Times are in Kuwait (UTC+3 all year, no daylight saving), the same rule the
 * database trigger enforces: 10:00 to 20:00, on the hour or half hour, from an
 * hour from now up to 30 days ahead.
 */

export type ConsultationService = {
  id: string;
  name: string;
  description: string;
  durationMinutes: number;
  price: number;
  currency: string;
};

/** What the database stores. Only the server can change it. */
export type PaymentStatus = "unpaid" | "pending" | "paid" | "failed";

export type Booking = {
  id: string;
  userId: string;
  serviceId: string;
  startsAt: number;
  endsAt: number;
  notes: string | null;
  amount: number;
  currency: string;
  paymentStatus: PaymentStatus;
  holdExpiresAt: number;
  failureReason: string | null;
  paidAt: number | null;
  createdAt: number;
};

export type NewBooking = { serviceId: string; startsAt: number; notes: string };

export type BusyRange = { startsAt: number; endsAt: number };

/** What the user sees: "expired" is an unpaid/pending booking whose hold ran out. */
export type BookingState = PaymentStatus | "expired" | "past";

export const KUWAIT_OFFSET_MS = 3 * 60 * 60 * 1000;
export const OPEN_HOUR = 10;
export const CLOSE_HOUR = 20;
export const BOOK_DAYS_AHEAD = 30;
export const MIN_LEAD_MS = 60 * 60 * 1000;
export const SLOT_STEP_MINUTES = 30;
export const MAX_NOTES_LENGTH = 500;

/** "2026-12-24" in Kuwait for a timestamp. */
export function kuwaitDayKey(ms: number): string {
  return new Date(ms + KUWAIT_OFFSET_MS).toISOString().slice(0, 10);
}

/** Timestamp of hh:mm Kuwait time on a Kuwait day key. */
export function kuwaitTime(dayKey: string, hour: number, minute = 0): number {
  const [y, m, d] = dayKey.split("-").map(Number);
  return Date.UTC(y, m - 1, d, hour, minute) - KUWAIT_OFFSET_MS;
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "Thu, 24 Dec" (Kuwait). Done by hand so it is identical on web and Hermes. */
export function formatKuwaitDay(ms: number): string {
  const d = new Date(ms + KUWAIT_OFFSET_MS);
  return `${WEEKDAYS[d.getUTCDay()]}, ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
}

/** "4:30 PM" (Kuwait). */
export function formatKuwaitTime(ms: number): string {
  const d = new Date(ms + KUWAIT_OFFSET_MS);
  const h = d.getUTCHours();
  const m = String(d.getUTCMinutes()).padStart(2, "0");
  return `${h % 12 === 0 ? 12 : h % 12}:${m} ${h < 12 ? "AM" : "PM"}`;
}

/** "Thu, 24 Dec · 4:30 PM – 5:00 PM" */
export function formatBookingTime(b: Pick<Booking, "startsAt" | "endsAt">): string {
  return `${formatKuwaitDay(b.startsAt)} · ${formatKuwaitTime(b.startsAt)} – ${formatKuwaitTime(b.endsAt)}`;
}

/** The next days a consultation can still be booked on (today included if a slot is left). */
export function bookableDays(now: number, days = BOOK_DAYS_AHEAD): { key: string; label: string }[] {
  const out: { key: string; label: string }[] = [];
  const first = kuwaitDayKey(now);
  for (let i = 0; i <= days; i++) {
    const noon = kuwaitTime(first, 12) + i * 24 * 60 * 60 * 1000;
    const key = kuwaitDayKey(noon);
    if (kuwaitTime(key, CLOSE_HOUR - 1) < now + MIN_LEAD_MS) continue; // nothing left today
    if (kuwaitTime(key, OPEN_HOUR) > now + days * 24 * 60 * 60 * 1000) break;
    out.push({ key, label: i === 0 ? `Today, ${formatKuwaitDay(noon).split(", ")[1]}` : formatKuwaitDay(noon) });
  }
  return out;
}

export type Slot = { startsAt: number; label: string; available: boolean };

/** Every start time on a day for a session of `durationMinutes`, marked free or taken. */
export function slotsForDay(dayKey: string, durationMinutes: number, busy: BusyRange[], now: number): Slot[] {
  const slots: Slot[] = [];
  const close = kuwaitTime(dayKey, CLOSE_HOUR);
  const latest = now + BOOK_DAYS_AHEAD * 24 * 60 * 60 * 1000;
  for (let t = kuwaitTime(dayKey, OPEN_HOUR); t + durationMinutes * 60_000 <= close; t += SLOT_STEP_MINUTES * 60_000) {
    if (t < now + MIN_LEAD_MS || t > latest) continue;
    const end = t + durationMinutes * 60_000;
    const clash = busy.some((b) => b.startsAt < end && b.endsAt > t);
    slots.push({ startsAt: t, label: formatKuwaitTime(t), available: !clash });
  }
  return slots;
}

export function bookingState(b: Booking, now: number): BookingState {
  if (b.paymentStatus === "paid") return "paid";
  if (b.paymentStatus === "failed") return b.startsAt < now ? "past" : "failed";
  if (b.startsAt < now + MIN_LEAD_MS) return "past";
  if (b.holdExpiresAt < now) return "expired";
  return b.paymentStatus;
}

export type StateInfo = { label: string; tone: "emerald" | "amber" | "red" | "zinc"; canPay: boolean };

export const BOOKING_STATES: Record<BookingState, StateInfo> = {
  unpaid: { label: "Awaiting payment", tone: "amber", canPay: true },
  pending: { label: "Payment in progress", tone: "amber", canPay: true },
  paid: { label: "Paid · confirmed", tone: "emerald", canPay: false },
  failed: { label: "Payment failed", tone: "red", canPay: true },
  expired: { label: "Checkout expired", tone: "zinc", canPay: true },
  past: { label: "Not paid · time passed", tone: "zinc", canPay: false },
};

/** The database lets a customer delete only bookings that never reached Tap, or failed. */
export function canDeleteBooking(b: Booking): boolean {
  return b.paymentStatus === "unpaid" || b.paymentStatus === "failed";
}

/** Upcoming first (soonest at the top), then the rest newest first. */
export function sortBookings(list: Booking[], now: number): Booking[] {
  const upcoming = list.filter((b) => b.endsAt >= now).sort((a, b) => a.startsAt - b.startsAt);
  const past = list.filter((b) => b.endsAt < now).sort((a, b) => b.startsAt - a.startsAt);
  return [...upcoming, ...past];
}
