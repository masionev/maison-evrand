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
  if (!authorized(request, env)) return json({ error: "Unauthorized or enquiry administration is not configured." }, 503);
  let body;
  try { body = await request.json(); } catch { return json({ error: "Invalid request." }, 400); }
  if (typeof body?.id !== "string" || !["new", "reviewing", "replied", "closed"].includes(body?.status)) {
    return json({ error: "Choose a valid enquiry status." }, 400);
  }
  try {
    const result = await env.DB.prepare("UPDATE customer_enquiries SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?")
      .bind(body.status, body.id).run();
    if (result.meta?.changes !== 1) return json({ error: "Enquiry not found." }, 404);
    return json({ ok: true });
  } catch { return json({ error: "Enquiry status could not be updated." }, 503); }
}


export async function onRequestPost({ request, env }) {
  if (!authorized(request, env)) return json({ error: "Unauthorized." }, 401);
  if (env.PAYMENTS_ENABLED !== "verified-manual-approval") return json({ error: "Payment links are not enabled for this Preview environment." }, 403);
  if (!env.DB || !env.RAZORPAY_KEY_ID || !env.RAZORPAY_KEY_SECRET) return json({ error: "Razorpay is not configured for Preview." }, 503);
  let body;
  try { body = await request.json(); } catch { return json({ error: "Invalid request." }, 400); }
  const id = typeof body?.id === "string" ? body.id : "";
  const shipping = Number(body?.shipping_minor);
  if (!/^ME-[A-F0-9-]{36}$/i.test(id) || !Number.isSafeInteger(shipping) || shipping < 0 || shipping > 1000000) {
    return json({ error: "Enter a valid enquiry reference and verified shipping amount in USD cents." }, 400);
  }
  try {
    const enquiry = await env.DB.prepare(`SELECT id, customer_name, customer_email, customer_phone, item_subtotal_minor,
      currency, payment_status, payment_link_url FROM customer_enquiries WHERE id = ?`).bind(id).first();
    if (!enquiry) return json({ error: "Enquiry not found." }, 404);
    if (enquiry.payment_status === "paid") return json({ error: "This enquiry is already paid." }, 409);
    if (enquiry.payment_link_url) return json({ error: "A payment link already exists for this enquiry.", payment_url: enquiry.payment_link_url }, 409);
    const total = enquiry.item_subtotal_minor + shipping;
    if (!Number.isSafeInteger(total) || total <= 0 || total > 2000000) return json({ error: "The verified total is outside the permitted range." }, 400);
    const reserve = await env.DB.prepare("UPDATE customer_enquiries SET payment_status = 'creating_link', shipping_minor = ?, final_total_minor = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND payment_status = 'unpaid' AND payment_link_url IS NULL")
      .bind(shipping, total, id).run();
    if (reserve.meta?.changes !== 1) return json({ error: "A payment link is already being created or this enquiry has changed. Reload the enquiry." }, 409);
    const response = await fetch("https://api.razorpay.com/v1/payment_links", {
      method: "POST",
      headers: { "Authorization": "Basic " + btoa(env.RAZORPAY_KEY_ID + ":" + env.RAZORPAY_KEY_SECRET), "Content-Type": "application/json" },
      body: JSON.stringify({
        amount: total, currency: "USD", accept_partial: false,
        reference_id: id, description: "Maison Évrand order " + id,
        customer: { name: enquiry.customer_name, email: enquiry.customer_email, contact: enquiry.customer_phone },
        notify: { email: true, sms: false }, reminder_enable: false,
        notes: { enquiry_id: id, item_subtotal_minor: String(enquiry.item_subtotal_minor), shipping_minor: String(shipping) }
      }),
      signal: AbortSignal.timeout(20000),
    });
    const link = await response.json().catch(() => ({}));
    if (!response.ok || !link.id || !link.short_url || link.amount !== total || link.currency !== "USD") {
      await env.DB.prepare("UPDATE customer_enquiries SET payment_status = 'unpaid', shipping_minor = NULL, final_total_minor = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND payment_status = 'creating_link'")
        .bind(id).run();
      return json({ error: "Razorpay could not create the payment link. No payment has been taken. Check account currency and international-payment eligibility." }, 502);
    }
    await env.DB.prepare("UPDATE customer_enquiries SET payment_status = 'link_created', razorpay_payment_link_id = ?, payment_link_url = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND payment_status = 'creating_link'")
      .bind(link.id, link.short_url, id).run();
    return json({ ok: true, payment_url: link.short_url, amount_minor: total, currency: "USD", payment_link_id: link.id });
  } catch {
    // Keep the reservation locked when the provider outcome is uncertain.
    // Check Razorpay before any manual recovery to avoid duplicate links.
    return json({ error: "The payment-link result is uncertain. Check Razorpay before retrying; the enquiry is locked against duplicate links." }, 503);
  }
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
      return json({ error: "This enquiry cannot be deleted because it was not found or it has a payment link/payment activity. Keep it for your records." }, 409);
    }
    return json({ ok: true });
  } catch {
    return json({ error: "Enquiry could not be deleted." }, 503);
  }
}
