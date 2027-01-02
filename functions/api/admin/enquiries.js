import { sendEnquiryPaymentConfirmationOnce, sendEnquiryShippingUpdateOnce } from "../../_shared/order-email.js";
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
      currency, status, support_email_status, shipping_minor, final_total_minor, payment_link_url, payment_status, paid_at, payment_confirmation_email_status, shipping_email_status, tracking_number, tracking_url, created_at, updated_at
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
    if (body.action === "set_tracking") {
      const number = typeof body.tracking_number === "string" ? body.tracking_number.trim().slice(0, 100) : "";
      let url; try { url = new URL(body.tracking_url); } catch { return json({ error: "Enter a valid carrier tracking URL." }, 400); }
      if (!number || url.protocol !== "https:" || url.username || url.password) return json({ error: "Enter a tracking number and secure HTTPS tracking URL." }, 400);
      const saved = await env.DB.prepare("UPDATE customer_enquiries SET tracking_number = ?, tracking_url = ?, shipping_email_status = 'pending', updated_at = CURRENT_TIMESTAMP WHERE id = ? AND payment_status = 'paid'").bind(number, url.toString(), body.id).run();
      if (saved.meta?.changes !== 1) return json({ error: "Paid enquiry not found or tracking was not saved." }, 404);
      const email = await sendEnquiryShippingUpdateOnce(env, body.id);
      return json({ ok: true, email_sent: email.sent, email_status: email.reason || "sent" });
    }
    if (body.action === "retry_payment_confirmation_email") {
      await env.DB.prepare("UPDATE customer_enquiries SET payment_confirmation_email_status = 'pending' WHERE id = ? AND payment_status = 'paid' AND payment_confirmation_email_status IN ('failed', 'sending')").bind(body.id).run();
      const email = await sendEnquiryPaymentConfirmationOnce(env, body.id);
      return json({ ok: email.sent, result: email.reason || "sent" }, email.sent ? 200 : 409);
    }
    if (body.action === "retry_shipping_email") {
      await env.DB.prepare("UPDATE customer_enquiries SET shipping_email_status = 'pending' WHERE id = ? AND payment_status = 'paid' AND tracking_number IS NOT NULL AND shipping_email_status IN ('failed', 'sending')").bind(body.id).run();
      const email = await sendEnquiryShippingUpdateOnce(env, body.id);
      return json({ ok: email.sent, result: email.reason || "sent" }, email.sent ? 200 : 409);
    }
    if (body.action === "remove_payment_link") {
      const result = await env.DB.prepare(`UPDATE customer_enquiries
        SET payment_status = 'unpaid', payment_link_url = NULL, razorpay_payment_link_id = NULL,
            shipping_minor = NULL, final_total_minor = NULL, updated_at = CURRENT_TIMESTAMP
        WHERE id = ? AND payment_status = 'link_created' AND paid_at IS NULL`).bind(body.id).run();
      if (result.meta?.changes !== 1) return json({ error: "Only an unpaid saved payment link can be removed. Paid records are protected." }, 409);
      return json({ ok: true });
    }
    if (body.action === "mark_paid") {
      const result = await env.DB.prepare(`UPDATE customer_enquiries
        SET payment_status = 'paid', paid_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
        WHERE id = ? AND payment_status = 'link_created' AND payment_link_url IS NOT NULL`).bind(body.id).run();
      if (result.meta?.changes !== 1) return json({ error: "Only an enquiry with a saved payment link can be marked paid. Verify payment in Razorpay first." }, 409);
      const email = await sendEnquiryPaymentConfirmationOnce(env, body.id);
      return json({ ok: true, email_sent: email.sent, email_status: email.reason || "sent" });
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
  const shipping = Number(body?.shipping_minor);
  const rawUrl = typeof body?.payment_link_url === "string" ? body.payment_link_url.trim() : "";
  if (!/^ME-[A-F0-9-]{36}$/i.test(id) || !Number.isSafeInteger(shipping) || shipping < 0 || shipping > 1000000) {
    return json({ error: "Enter a valid enquiry reference and verified shipping amount in USD cents." }, 400);
  }
  let parsed;
  try { parsed = new URL(rawUrl); } catch { return json({ error: "Paste a valid Razorpay payment-link URL." }, 400); }
  if (parsed.protocol !== "https:" || !["rzp.io", "razorpay.com", "www.razorpay.com"].includes(parsed.hostname)) {
    return json({ error: "Use a secure Razorpay payment link (rzp.io or razorpay.com)." }, 400);
  }
  try {
    const enquiry = await env.DB.prepare("SELECT item_subtotal_minor, payment_status, payment_link_url FROM customer_enquiries WHERE id = ?").bind(id).first();
    if (!enquiry) return json({ error: "Enquiry not found." }, 404);
    if (enquiry.payment_status !== "unpaid" || enquiry.payment_link_url) return json({ error: "This enquiry already has payment activity or a saved link." }, 409);
    const total = enquiry.item_subtotal_minor + shipping;
    if (!Number.isSafeInteger(total) || total <= 0 || total > 2000000) return json({ error: "The verified total is outside the permitted range." }, 400);
    const result = await env.DB.prepare(`UPDATE customer_enquiries
      SET shipping_minor = ?, final_total_minor = ?, payment_link_url = ?, payment_status = 'link_created', updated_at = CURRENT_TIMESTAMP
      WHERE id = ? AND payment_status = 'unpaid' AND payment_link_url IS NULL`).bind(shipping, total, parsed.toString(), id).run();
    if (result.meta?.changes !== 1) return json({ error: "This enquiry changed. Reload and try again." }, 409);
    return json({ ok: true, payment_url: parsed.toString(), amount_minor: total, currency: "USD" });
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
