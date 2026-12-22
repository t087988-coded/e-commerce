// Shared by booking-checkout and tap-webhook: talking to Tap, and the one place
// that turns a Tap charge into a booking's payment_status.
//
// Rule: a booking only becomes "paid" from a charge we fetched from Tap ourselves
// with the secret key. Nothing the browser or the webhook body says is trusted alone.

import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2";

export const TAP_API = "https://api.tap.company/v2";

export const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

export function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, "Content-Type": "application/json" },
  });
}

export function tapKey(): string | null {
  return Deno.env.get("TAP_SECRET_KEY") ?? null;
}

/** Service-role client: bypasses RLS and column grants. Only edge functions hold it. */
export function adminClient(): SupabaseClient {
  return createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export type TapCharge = {
  id: string;
  status: string;
  amount: number;
  currency: string;
  metadata?: Record<string, string>;
  reference?: { transaction?: string; order?: string; gateway?: string; payment?: string };
  transaction?: { url?: string; created?: string | number };
  response?: { code?: string; message?: string };
};

export type Booking = {
  id: string;
  user_id: string;
  service_id: string;
  starts_at: string;
  ends_at: string;
  amount: number | string;
  currency: string;
  payment_status: "unpaid" | "pending" | "paid" | "failed";
  hold_expires_at: string;
  checkout_attempt: number;
  tap_charge_id: string | null;
  checkout_url: string | null;
};

export async function tapRequest(path: string, init: RequestInit = {}): Promise<TapCharge> {
  const res = await fetch(`${TAP_API}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${tapKey()}`,
      "Content-Type": "application/json",
      accept: "application/json",
      ...(init.headers ?? {}),
    },
  });
  const body = await res.json().catch(() => null);
  if (!res.ok || !body?.id) {
    console.error("Tap error", res.status, JSON.stringify(body));
    throw new Error(body?.errors?.[0]?.description ?? `Tap answered ${res.status}`);
  }
  return body as TapCharge;
}

export const fetchCharge = (id: string) => tapRequest(`/charges/${encodeURIComponent(id)}`);

/* ---------- Webhook signature (Tap "hashstring" header) ---------- */

const THREE_DECIMALS = new Set(["KWD", "BHD", "OMR", "JOD"]);

async function hmacHex(message: string, secret: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(message));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/**
 * x_id{id}x_amount{amount}x_currency{currency}x_gateway_reference{..}x_payment_reference{..}x_status{..}x_created{..},
 * HMAC-SHA256 with the secret key. Tap's docs say the amount is rounded to the
 * currency's decimals (KWD: 3) but don't show the exact text, so both forms are tried.
 */
export async function verifyHashstring(charge: TapCharge, header: string | null, secret: string): Promise<boolean> {
  if (!header) return false;
  const decimals = THREE_DECIMALS.has(charge.currency) ? 3 : 2;
  const amounts = new Set([Number(charge.amount).toFixed(decimals), String(charge.amount)]);
  for (const amount of amounts) {
    const text =
      `x_id${charge.id}x_amount${amount}x_currency${charge.currency}` +
      `x_gateway_reference${charge.reference?.gateway ?? ""}x_payment_reference${charge.reference?.payment ?? ""}` +
      `x_status${charge.status}x_created${charge.transaction?.created ?? ""}`;
    if (safeEqual(await hmacHex(text, secret), header.toLowerCase())) return true;
  }
  return false;
}

/* ---------- Charge -> booking ---------- */

const FAILED = new Set(["ABANDONED", "CANCELLED", "FAILED", "DECLINED", "RESTRICTED", "VOID", "TIMEDOUT", "UNKNOWN"]);

export function bookingIdOf(charge: TapCharge): string | null {
  return charge.metadata?.booking_id ?? charge.reference?.transaction ?? null;
}

/**
 * Applies a charge we fetched from Tap to its booking. Safe to run any number of
 * times for the same charge: "paid" is never undone, and only the booking's
 * current charge can mark it failed.
 */
export async function applyCharge(
  db: SupabaseClient,
  charge: TapCharge,
  source: "webhook" | "refresh",
): Promise<Booking["payment_status"] | null> {
  const bookingId = bookingIdOf(charge);
  if (!bookingId) {
    console.warn("Charge without a booking id", charge.id);
    return null;
  }

  const { data: booking } = await db.from("bookings").select("*").eq("id", bookingId).maybeSingle<Booking>();

  // Audit trail; the unique (charge, status) key makes a duplicate webhook a no-op here.
  await db
    .from("payment_events")
    .upsert(
      { booking_id: booking?.id ?? null, tap_charge_id: charge.id, tap_status: charge.status, source, payload: charge },
      { onConflict: "tap_charge_id,tap_status", ignoreDuplicates: true },
    );

  if (!booking) {
    console.warn("Charge for an unknown booking", charge.id, bookingId);
    return null;
  }
  if (booking.payment_status === "paid") return "paid";

  const amountMatches =
    Math.abs(Number(charge.amount) - Number(booking.amount)) < 0.0005 && charge.currency === booking.currency;

  if (charge.status === "CAPTURED") {
    if (!amountMatches) {
      console.error("Captured amount does not match booking", charge.id, charge.amount, booking.amount);
      await db
        .from("bookings")
        .update({ tap_status: charge.status, failure_reason: "Amount mismatch, contact support", updated_at: new Date().toISOString() })
        .eq("id", booking.id);
      return booking.payment_status;
    }
    // Money was taken: mark paid even if it came from an older checkout attempt.
    const { data } = await db
      .from("bookings")
      .update({
        payment_status: "paid",
        paid_at: new Date().toISOString(),
        tap_charge_id: charge.id,
        tap_status: charge.status,
        failure_reason: null,
        checkout_url: null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", booking.id)
      .neq("payment_status", "paid")
      .select("payment_status")
      .maybeSingle();
    return data?.payment_status ?? "paid";
  }

  if (FAILED.has(charge.status) && booking.tap_charge_id === charge.id) {
    const { data } = await db
      .from("bookings")
      .update({
        payment_status: "failed",
        tap_status: charge.status,
        failure_reason: charge.response?.message ?? charge.status.toLowerCase(),
        checkout_url: null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", booking.id)
      .eq("tap_charge_id", charge.id)
      .in("payment_status", ["pending", "unpaid"])
      .select("payment_status")
      .maybeSingle();
    return data?.payment_status ?? booking.payment_status;
  }

  // INITIATED (customer still at checkout) or a late result for an old attempt.
  return booking.payment_status;
}
