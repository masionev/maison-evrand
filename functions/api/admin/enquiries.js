const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
});
function equal(a, b) {
  if (!a || !b || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
function authorized(request, env) {
  const expected = env.ADMIN_REVIEW_TOKEN || "";
  const supplied = request.headers.get("x-admin-review-token") || "";
  return expected.length >= 32 && supplied.length >= 32 && equal(expected, supplied);
}
export async function onRequestGet({ request, env }) {
  if (!authorized(request, env)) return json({ error: "Unauthorized or enquiry administration is not configured." }, 503);
  const status = new URL(request.url).searchParams.get("status") || "new";
  if (!["new", "reviewing", "replied", "closed"].includes(status)) return json({ error: "Invalid status." }, 400);
  try {
    const result = await env.DB.prepare(`SELECT id, customer_name, customer_email, customer_phone, address_line1,
      address_line2, city, state_region, postal_code, country_code, items_json, item_subtotal_minor,
      currency, status, support_email_status, shipping_minor, final_total_minor, payment_link_url, payment_status, paid_at, created_at, updated_at
      FROM customer_enquiries WHERE status = ? ORDER BY created_at DESC LIMIT 100`).bind(status).all();
    return json({ enquiries: result.results || [] });
  } catch { return json({ error: "Enquiry records are unavailable. Apply the latest Preview D1 migration." }, 503); }
}
export async function onRequestPatch({ request, env }) {
  if (!authorized(request, env)) return json({ error: "Unauthorized." }, 401);
  let body;
  try { body = await request.json(); } catch { return json({ error: "Invalid request." }, 400); }
  if (typeof body?.id !== "string") return json({ error: "Invalid enquiry reference." }, 400);
  try {
    if (body.action === "remove_payment_link") {
      const result = await env.DB.prepare(`UPDATE customer_enquiries
        SET payment_status = 'unpaid', payment_link_url = NULL, razorpay_payment_link_id = NULL,
            shipping_minor = NULL, final_total_minor = NULL, updated_at = CURRENT_TIMESTAMP
        WHERE id = ? AND payment_status = 'link_created' AND paid_at IS NULL`).bind(body.id).run();
      if (result.meta?.changes !== 1) return json({ error: "Only an unpaid saved payment link can be removed. Paid records are protected." }, 409);
      return json({ ok: true });
    }
    if (body.action === "mark_paid") {
      return json({ error: "Payment is recorded only from Razorpay's signed payment_link.paid webhook. Do not mark it manually; check the Razorpay payment status and webhook configuration." }, 409);
    }
    if (!["new", "reviewing", "replied", "closed"].includes(body?.status)) return json({ error: "Choose a valid enquiry status." }, 400);
    const result = await env.DB.prepare("UPDATE customer_enquiries SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?")
      .bind(body.status, body.id).run();
    if (result.meta?.changes !== 1) return json({ error: "Enquiry not found." }, 404);
    return json({ ok: true });
  } catch { return json({ error: "Enquiry could not be updated." }, 503); }
}


export async function onRequestPost({ request, env }) {
  if (!authorized(request, env)) return json({ error: "Unauthorized." }, 401);
  if (!env.DB) return json({ error: "Database is not configured." }, 503);
  let body;
  try { body = await request.json(); } catch { return json({ error: "Invalid request." }, 400); }
  const id = typeof body?.id === "string" ? body.id : "";
  if (body?.action === "create_payment_link") {
    const shipping = Number(body?.shipping_minor);
    if (!/^ME-[A-F0-9-]{36}$/i.test(id) || !Number.isSafeInteger(shipping) || shipping < 0 || shipping > 1000000) {
      return json({ error: "Enter a valid enquiry reference and verified shipping amount in USD cents." }, 400);
    }
    if (!env.RAZORPAY_KEY_ID || !env.RAZORPAY_KEY_SECRET) return json({ error: "Razorpay API credentials are not configured in this Preview environment." }, 503);
    let locked = false;
    try {
      const enquiry = await env.DB.prepare(`SELECT customer_name, customer_email, customer_phone, item_subtotal_minor, currency, payment_status, payment_link_url FROM customer_enquiries WHERE id = ?`).bind(id).first();
      if (!enquiry) return json({ error: "Enquiry not found." }, 404);
      if (enquiry.currency !== "USD") return json({ error: "Only verified USD enquiries can receive a payment link." }, 409);
      if (enquiry.payment_status !== "unpaid" || enquiry.payment_link_url) return json({ error: "This enquiry already has payment activity or a saved link. Reload before continuing." }, 409);
      const total = enquiry.item_subtotal_minor + shipping;
      if (!Number.isSafeInteger(total) || total <= 0 || total > 2000000) return json({ error: "The verified total is outside the permitted range." }, 400);
      const claim = await env.DB.prepare(`UPDATE customer_enquiries SET payment_status = 'creating_link', shipping_minor = ?, final_total_minor = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND payment_status = 'unpaid' AND payment_link_url IS NULL AND razorpay_payment_link_id IS NULL`).bind(shipping, total, id).run();
      if (claim.meta?.changes !== 1) return json({ error: "Another request has already started for this enquiry. Reload the enquiry before trying again." }, 409);
      locked = true;
      const auth = "Basic " + btoa(env.RAZORPAY_KEY_ID + ":" + env.RAZORPAY_KEY_SECRET);
      const providerResponse = await fetch("https://api.razorpay.com/v1/payment_links", {
        method: "POST",
        headers: { "Authorization": auth, "Content-Type": "application/json" },
        body: JSON.stringify({
          amount: total,
          currency: "USD",
          accept_partial: false,
          reference_id: id,
          description: "Maison Évrand customer enquiry " + id,
          customer: { name: enquiry.customer_name, email: enquiry.customer_email, contact: enquiry.customer_phone },
          notify: { sms: false, email: false },
          reminder_enable: false,
          notes: { enquiry_id: id, brand: "Maison Évrand" }
        }),
        signal: AbortSignal.timeout(20000)
      });
      const providerLink = await providerResponse.json().catch(() => ({}));
      if (!providerResponse.ok) {
        await env.DB.prepare(`UPDATE customer_enquiries SET payment_status = 'unpaid', shipping_minor = NULL, final_total_minor = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND payment_status = 'creating_link' AND razorpay_payment_link_id IS NULL`).bind(id).run();
        locked = false;
        return json({ error: providerLink.error?.description || "Razorpay declined the payment-link request. Check the Razorpay account and try again." }, 422);
      }
      const paymentLinkId = typeof providerLink.id === "string" ? providerLink.id : "";
      const providerUrl = typeof providerLink.short_url === "string" ? providerLink.short_url : "";
      let parsed;
      try { parsed = new URL(providerUrl); } catch { return json({ error: "Razorpay may have created the link, but its response could not be safely verified. This enquiry is locked to prevent duplicate links. Check Razorpay before recovery." }, 502); }
      if (!/^plink_[A-Za-z0-9]+$/.test(paymentLinkId) || parsed.protocol !== "https:" || !["rzp.io", "razorpay.com", "www.razorpay.com"].includes(parsed.hostname) || providerLink.amount !== total || providerLink.currency !== "USD" || providerLink.reference_id !== id) {
        return json({ error: "Razorpay may have created a link, but its details did not pass verification. This enquiry is locked to prevent duplicates. Check Razorpay before recovery." }, 502);
      }
      const saved = await env.DB.prepare(`UPDATE customer_enquiries SET payment_status = 'link_created', payment_link_url = ?, razorpay_payment_link_id = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND payment_status = 'creating_link'`).bind(parsed.toString(), paymentLinkId, id).run();
      if (saved.meta?.changes !== 1) return json({ error: "Razorpay created the link, but the enquiry could not be updated. Do not create another link; check Razorpay and the admin enquiry." }, 503);
      locked = false;
      return json({ ok: true, payment_url: parsed.toString(), amount_minor: total, currency: "USD", razorpay_verified: true });
    } catch {
      // A network timeout can happen after Razorpay creates a link. Keep the
      // creating_link lock; check Razorpay before any manual recovery.
      return json({ error: "The Razorpay request did not finish clearly. The enquiry is locked to prevent duplicate charges. Check Razorpay before retrying." }, 504);
    }
  }
  const shipping = Number(body?.shipping_minor);
  const rawUrl = typeof body?.payment_link_url === "string" ? body.payment_link_url.trim() : "";
  const paymentLinkId = typeof body?.razorpay_payment_link_id === "string" ? body.razorpay_payment_link_id.trim() : "";
  if (!/^ME-[A-F0-9-]{36}$/i.test(id) || !/^plink_[A-Za-z0-9]+$/.test(paymentLinkId) || !Number.isSafeInteger(shipping) || shipping < 0 || shipping > 1000000) {
    return json({ error: "Enter a valid enquiry reference and verified shipping amount in USD cents." }, 400);
  }
  let parsed;
  try { parsed = new URL(rawUrl); } catch { return json({ error: "Paste a valid Razorpay payment-link URL." }, 400); }
  if (parsed.protocol !== "https:" || !["rzp.io", "razorpay.com", "www.razorpay.com"].includes(parsed.hostname)) {
    return json({ error: "Use a secure Razorpay payment link (rzp.io or razorpay.com)." }, 400);
  }
  if (!env.RAZORPAY_KEY_ID || !env.RAZORPAY_KEY_SECRET) return json({ error: "Razorpay verification is not configured on this environment." }, 503);
  try {
    const enquiry = await env.DB.prepare("SELECT item_subtotal_minor, payment_status, payment_link_url FROM customer_enquiries WHERE id = ?").bind(id).first();
    if (!enquiry) return json({ error: "Enquiry not found." }, 404);
    if (enquiry.payment_status !== "unpaid" || enquiry.payment_link_url) return json({ error: "This enquiry already has payment activity or a saved link." }, 409);
    const total = enquiry.item_subtotal_minor + shipping;
    if (!Number.isSafeInteger(total) || total <= 0 || total > 2000000) return json({ error: "The verified total is outside the permitted range." }, 400);
    // Fetch the link directly from Razorpay. Do not trust a URL/ID pasted into
    // the admin form unless its provider-side amount and reference match.
    const providerResponse = await fetch("https://api.razorpay.com/v1/payment_links/" + encodeURIComponent(paymentLinkId), {
      headers: { "Authorization": "Basic " + btoa(env.RAZORPAY_KEY_ID + ":" + env.RAZORPAY_KEY_SECRET) },
      signal: AbortSignal.timeout(15000),
    });
    const providerLink = await providerResponse.json().catch(() => ({}));
    if (!providerResponse.ok || providerLink.id !== paymentLinkId) return json({ error: "Razorpay could not verify this payment link ID." }, 422);
    if (providerLink.reference_id !== id) return json({ error: "In Razorpay, set the payment link Reference ID to this exact enquiry reference: " + id }, 422);
    if (providerLink.amount !== total || providerLink.currency !== "USD") return json({ error: "The Razorpay link amount must exactly match the verified total of " + (total / 100).toFixed(2) + " USD." }, 422);
    if (!["created", "issued"].includes(providerLink.status) || providerLink.amount_paid > 0) return json({ error: "This Razorpay link is not an unpaid, active link. Create a new link before saving it." }, 422);
    const providerUrl = typeof providerLink.short_url === "string" ? providerLink.short_url : parsed.toString();
    let verifiedUrl;
    try { verifiedUrl = new URL(providerUrl); } catch { return json({ error: "Razorpay returned an invalid payment URL." }, 502); }
    if (verifiedUrl.protocol !== "https:" || !["rzp.io", "razorpay.com", "www.razorpay.com"].includes(verifiedUrl.hostname)) return json({ error: "Razorpay returned an unsupported payment URL." }, 502);
    const result = await env.DB.prepare(`UPDATE customer_enquiries
      SET shipping_minor = ?, final_total_minor = ?, payment_link_url = ?, razorpay_payment_link_id = ?,
          payment_status = 'link_created', updated_at = CURRENT_TIMESTAMP
      WHERE id = ? AND payment_status = 'unpaid' AND payment_link_url IS NULL
        AND razorpay_payment_link_id IS NULL`) .bind(shipping, total, verifiedUrl.toString(), paymentLinkId, id).run();
    if (result.meta?.changes !== 1) return json({ error: "This enquiry changed. Reload and try again." }, 409);
    return json({ ok: true, payment_url: verifiedUrl.toString(), amount_minor: total, currency: "USD", razorpay_verified: true });
  } catch { return json({ error: "Could not save the manual payment link." }, 503); }
}


export async function onRequestDelete({ request, env }) {
  if (!authorized(request, env)) return json({ error: "Unauthorized." }, 401);
  let body;
  try { body = await request.json(); } catch { return json({ error: "Invalid request." }, 400); }
  const id = typeof body?.id === "string" ? body.id : "";
  if (!/^ME-[A-F0-9-]{36}$/i.test(id)) return json({ error: "Invalid enquiry reference." }, 400);
  try {
    const result = await env.DB.prepare(`DELETE FROM customer_enquiries
      WHERE id = ? AND payment_status = 'unpaid'
      AND payment_link_url IS NULL AND razorpay_payment_link_id IS NULL`).bind(id).run();
    if (result.meta?.changes !== 1) {
      return json({ error: "This enquiry cannot be deleted because it was not found or it has a payment link/payment activity. Remove an unpaid saved link first, or keep the record if payment has been made." }, 409);
    }
    return json({ ok: true });
  } catch {
    return json({ error: "Enquiry could not be deleted." }, 503);
  }
}
