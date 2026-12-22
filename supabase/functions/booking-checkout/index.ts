// Starts (or resumes) Tap checkout for one of the signed-in user's bookings, or
// re-checks its payment with Tap. Supabase verifies the user's JWT first.
//
//   POST { booking_id, action: "pay" }      -> { status, url? }
//   POST { booking_id, action: "refresh" }  -> { status }
//
// Bad weather handled here:
//   * double-tap / two tabs: both requests share one Tap idempotency key per
//     attempt, so Tap returns the same charge and the same checkout page;
//   * coming back to an open checkout: the existing page is reused while it's live;
//   * declined / abandoned: the booking is "failed" and "pay" starts a new attempt,
//     as long as the time slot is still free;
//   * the price always comes from the booking row (set by the database), never the app.

import { adminClient, applyCharge, cors, fetchCharge, json, tapKey, tapRequest, type Booking } from "../_shared/tap.ts";

const CHECKOUT_MINUTES = 30; // Tap's page expires after this...
const HOLD_MINUTES = CHECKOUT_MINUTES + 5; // ...and the slot is held a little longer.

const SITE_URL = (Deno.env.get("SITE_URL") ?? "https://budget-tracker-nu-wheat.vercel.app").replace(/\/$/, "");

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Use POST." }, 405);
  if (!tapKey()) return json({ error: "Payments aren't set up yet (TAP_SECRET_KEY is missing)." }, 503);

  const db = adminClient();
  const jwt = req.headers.get("Authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  const { data: auth } = await db.auth.getUser(jwt);
  const user = auth?.user;
  if (!user) return json({ error: "Please sign in again." }, 401);

  let bookingId = "";
  let action = "pay";
  try {
    const body = await req.json();
    bookingId = String(body?.booking_id ?? "");
    action = body?.action === "refresh" ? "refresh" : "pay";
  } catch {
    return json({ error: "Send JSON like {\"booking_id\": \"...\"}." }, 400);
  }

  const load = async () =>
    (await db.from("bookings").select("*").eq("id", bookingId).eq("user_id", user.id).maybeSingle<Booking>()).data;

  let booking = await load();
  if (!booking) return json({ error: "Booking not found." }, 404);

  try {
    // Ask Tap first if there is a charge: the webhook may be late or lost.
    if (booking.tap_charge_id && booking.payment_status !== "paid") {
      await applyCharge(db, await fetchCharge(booking.tap_charge_id), "refresh");
      booking = (await load())!;
    }
    if (action === "refresh" || booking.payment_status === "paid") {
      return json({ status: booking.payment_status });
    }

    const holdLive = new Date(booking.hold_expires_at).getTime() > Date.now();

    // Still at checkout: send them back to the same page.
    if (booking.payment_status === "pending" && booking.checkout_url && holdLive) {
      return json({ status: "pending", url: booking.checkout_url });
    }

    if (new Date(booking.starts_at).getTime() < Date.now() + 60 * 60 * 1000) {
      return json({ error: "This time has passed. Please book a new time." }, 409);
    }

    // New attempt: claim it atomically so only one request moves the counter.
    const needsNewAttempt = booking.payment_status !== "pending" || !holdLive || booking.checkout_attempt === 0;
    if (needsNewAttempt) {
      const { data: taken } = await db.rpc("slot_taken", {
        p_starts: booking.starts_at,
        p_ends: booking.ends_at,
        p_ignore: booking.id,
      });
      if (taken) return json({ error: "Someone else booked this time. Please pick another." }, 409);

      await db
        .from("bookings")
        .update({
          checkout_attempt: booking.checkout_attempt + 1,
          payment_status: "pending",
          hold_expires_at: new Date(Date.now() + HOLD_MINUTES * 60_000).toISOString(),
          tap_charge_id: null,
          tap_status: null,
          checkout_url: null,
          failure_reason: null,
          updated_at: new Date().toISOString(),
        })
        .eq("id", booking.id)
        .eq("checkout_attempt", booking.checkout_attempt)
        .neq("payment_status", "paid");
      // Whether we won or a parallel request did, continue with the row as it is now.
      booking = (await load())!;
      if (booking.payment_status === "paid") return json({ status: "paid" });
      if (booking.checkout_url) return json({ status: "pending", url: booking.checkout_url });
    }

    const { data: service } = await db.from("consultation_services").select("name").eq("id", booking.service_id).single();
    const attempt = booking.checkout_attempt;

    const charge = await tapRequest("/charges", {
      method: "POST",
      headers: { lang_code: "en" },
      body: JSON.stringify({
        amount: Number(booking.amount),
        currency: booking.currency,
        customer_initiated: true,
        threeDSecure: true,
        save_card: false,
        description: `${service?.name ?? "Consultation"} booking`,
        metadata: { booking_id: booking.id, user_id: user.id },
        reference: {
          transaction: booking.id,
          order: booking.id,
          // Same key for every request in this attempt: Tap returns the same charge.
          idempotent: `${booking.id}-${attempt}`,
        },
        customer: {
          first_name: (user.email ?? "Customer").split("@")[0].slice(0, 40) || "Customer",
          email: user.email,
        },
        source: { id: "src_all" },
        transaction: { expiry: { period: CHECKOUT_MINUTES, type: "MINUTE" } },
        post: { url: `${Deno.env.get("SUPABASE_URL")}/functions/v1/tap-webhook` },
        redirect: { url: `${SITE_URL}/payment/return?booking=${booking.id}` },
      }),
    });

    await db
      .from("bookings")
      .update({
        tap_charge_id: charge.id,
        tap_status: charge.status,
        checkout_url: charge.transaction?.url ?? null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", booking.id)
      .eq("checkout_attempt", attempt)
      .eq("payment_status", "pending");

    if (charge.status !== "INITIATED") {
      // Declined or captured straight away (no hosted page needed).
      const status = await applyCharge(db, charge, "refresh");
      return json({ status });
    }
    if (!charge.transaction?.url) return json({ error: "Tap didn't return a checkout page. Try again." }, 502);
    return json({ status: "pending", url: charge.transaction.url });
  } catch (err) {
    console.error("Checkout failed", bookingId, err);
    return json({ error: "The payment service didn't respond. Try again." }, 502);
  }
});
