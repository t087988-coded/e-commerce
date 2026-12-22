/*
 * Consultation bookings: reads go straight to the tables (RLS shows each user
 * their own, admins all of them); payment goes through the booking-checkout
 * edge function, because only the server may talk to Tap or set payment_status.
 */

import type { Booking, BusyRange, ConsultationService, NewBooking, PaymentStatus } from "../domain/bookings";
import { ApiError, getSupabase } from "./client";

type ServiceRow = {
  id: string;
  name: string;
  description: string;
  duration_minutes: number;
  price: number | string;
  currency: string;
};

type BookingRow = {
  id: string;
  user_id: string;
  service_id: string;
  starts_at: string;
  ends_at: string;
  notes: string | null;
  amount: number | string;
  currency: string;
  payment_status: PaymentStatus;
  hold_expires_at: string;
  failure_reason: string | null;
  paid_at: string | null;
  created_at: string;
};

const BOOKING_COLUMNS =
  "id, user_id, service_id, starts_at, ends_at, notes, amount, currency, payment_status, hold_expires_at, failure_reason, paid_at, created_at";

const ms = (iso: string) => new Date(iso).getTime();

function bookingFromRow(r: BookingRow): Booking {
  return {
    id: r.id,
    userId: r.user_id,
    serviceId: r.service_id,
    startsAt: ms(r.starts_at),
    endsAt: ms(r.ends_at),
    notes: r.notes,
    amount: Number(r.amount),
    currency: r.currency,
    paymentStatus: r.payment_status,
    holdExpiresAt: ms(r.hold_expires_at),
    failureReason: r.failure_reason,
    paidAt: r.paid_at ? ms(r.paid_at) : null,
    createdAt: ms(r.created_at),
  };
}

export type CheckoutResult = { status: PaymentStatus; url?: string };

/** The edge function's own error message (e.g. "Someone else booked this time"). */
async function invokeCheckout(body: Record<string, string>): Promise<CheckoutResult> {
  const { data, error } = await getSupabase().functions.invoke("booking-checkout", { body });
  if (error) {
    let message = "The payment service didn't respond. Try again.";
    const ctx = (error as { context?: Response }).context;
    if (ctx && typeof ctx.json === "function") {
      const payload = await ctx.json().catch(() => null);
      if (payload?.error) message = payload.error;
    }
    throw new ApiError(message);
  }
  return data as CheckoutResult;
}

export const bookingsApi = {
  async services(): Promise<ConsultationService[]> {
    const { data, error } = await getSupabase()
      .from("consultation_services")
      .select("id, name, description, duration_minutes, price, currency")
      .order("sort_order");
    if (error) throw new ApiError("Could not load consultations", error);
    return (data as ServiceRow[]).map((r) => ({
      id: r.id,
      name: r.name,
      description: r.description,
      durationMinutes: r.duration_minutes,
      price: Number(r.price),
      currency: r.currency,
    }));
  },

  async list(): Promise<Booking[]> {
    const { data, error } = await getSupabase()
      .from("bookings")
      .select(BOOKING_COLUMNS)
      .order("starts_at", { ascending: false })
      .limit(200);
    if (error) throw new ApiError("Could not load your bookings", error);
    return (data as BookingRow[]).map(bookingFromRow);
  },

  async busy(from: number, to: number): Promise<BusyRange[]> {
    const { data, error } = await getSupabase().rpc("busy_slots", {
      p_from: new Date(from).toISOString(),
      p_to: new Date(to).toISOString(),
    });
    if (error) throw new ApiError("Could not check free times", error);
    return (data as { starts_at: string; ends_at: string }[]).map((r) => ({ startsAt: ms(r.starts_at), endsAt: ms(r.ends_at) }));
  },

  /** Only service, time and notes are sent; the database sets the price and status. */
  async create(draft: NewBooking): Promise<Booking> {
    const { data, error } = await getSupabase()
      .from("bookings")
      .insert({ service_id: draft.serviceId, starts_at: new Date(draft.startsAt).toISOString(), notes: draft.notes || null })
      .select(BOOKING_COLUMNS)
      .single();
    if (error) throw new ApiError(error.message);
    return bookingFromRow(data as BookingRow);
  },

  async remove(id: string) {
    const { error } = await getSupabase().from("bookings").delete().eq("id", id);
    if (error) throw new ApiError("Could not delete the booking", error);
  },

  /** Starts or resumes Tap checkout. Resolves with the hosted page URL to open. */
  pay: (id: string) => invokeCheckout({ booking_id: id, action: "pay" }),

  /** Asks the server to re-check the payment with Tap (if the webhook is late). */
  refresh: (id: string) => invokeCheckout({ booking_id: id, action: "refresh" }),
};
