// Tap calls this URL (post.url) after every payment. It is public (verify_jwt off)
// because Tap has no Supabase login, so it checks Tap's own signature instead,
// then fetches the charge from Tap again and only trusts that copy.
//
// Answers 200 for anything handled (including duplicates and unknown bookings) so
// Tap stops retrying, 401 for a bad signature, 500 when we should be retried.

import { adminClient, applyCharge, fetchCharge, json, tapKey, verifyHashstring, type TapCharge } from "../_shared/tap.ts";

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "Use POST." }, 405);

  const secret = tapKey();
  if (!secret) return json({ error: "TAP_SECRET_KEY is not set." }, 500);

  let posted: TapCharge;
  try {
    posted = JSON.parse(await req.text());
  } catch {
    return json({ error: "Body must be JSON." }, 400);
  }
  if (!posted?.id || !String(posted.id).startsWith("chg_")) {
    return json({ ok: true, ignored: "not a charge" });
  }

  if (!(await verifyHashstring(posted, req.headers.get("hashstring"), secret))) {
    console.warn("Webhook with a bad or missing hashstring", posted.id);
    return json({ error: "Invalid signature." }, 401);
  }

  try {
    const charge = await fetchCharge(posted.id);
    const status = await applyCharge(adminClient(), charge, "webhook");
    return json({ ok: true, status });
  } catch (err) {
    console.error("Webhook failed", posted.id, err);
    return json({ error: "Try again later." }, 500);
  }
});
