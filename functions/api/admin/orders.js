import { sendOrderConfirmationOnce } from "../../_shared/order-email.js";
const ALLOWED_FULFILMENT = new Set(["pending", "availability_check", "ordered", "shipped", "delivered", "cancelled"]);
function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
}
function secureEqual(a, b) {
  if (!a || !b || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
function authorized(request, env) {
  const supplied = (request.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
  return Boolean(env.ADMIN_API_SECRET) && secureEqual(supplied, env.ADMIN_API_SECRET);
}
export async function onRequestGet({ request, env }) {
  if (!authorized(request, env)) return json({ error: "Unauthorized." }, 401);
  const limit = Math.min(100, Math.max(1, Number(new URL(request.url).searchParams.get("limit")) || 50));
  try {
    const result = await env.DB.prepare(`SELECT order_id, razorpay_order_id, razorpay_payment_id, customer_name,
      customer_email, customer_phone, address_line1, address_line2, city, state_region, postal_code,
      country_code, amount_minor, currency, items_json, payment_status, fulfilment_status,
      refund_status, confirmation_email_status, confirmation_email_sent_at, created_at, updated_at
      FROM orders ORDER BY created_at DESC LIMIT ?`).bind(limit).all();
    return json({ orders: result.results || [] });
  } catch { return json({ error: "Order records are unavailable. Confirm the latest D1 migration has been applied." }, 503); }
}
export async function onRequestPatch({ request, env }) {
  if (!authorized(request, env)) return json({ error: "Unauthorized." }, 401);
  let body;
  try { body = await request.json(); } catch { return json({ error: "Invalid request." }, 400); }
  if (typeof body?.order_id !== "string" || !ALLOWED_FULFILMENT.has(body?.fulfilment_status)) return json({ error: "Invalid order status." }, 400);
  try {
    const result = await env.DB.prepare("UPDATE orders SET fulfilment_status = ?, updated_at = CURRENT_TIMESTAMP WHERE order_id = ? AND payment_status IN ('paid', 'partially_refunded')")
      .bind(body.fulfilment_status, body.order_id).run();
    if (result.meta?.changes !== 1) return json({ error: "Paid order not found or status unchanged." }, 404);
    return json({ ok: true });
  } catch { return json({ error: "Order status could not be updated." }, 503); }
}
export async function onRequestPost({ request, env }) {
  if (!authorized(request, env)) return json({ error: "Unauthorized." }, 401);
  let body;
  try { body = await request.json(); } catch { return json({ error: "Invalid request." }, 400); }
  if (typeof body?.order_id !== "string" || typeof body?.action !== "string") return json({ error: "Order reference and action are required." }, 400);
  if (body.action === "retry_confirmation_email") {
    try {
      await env.DB.prepare("UPDATE orders SET confirmation_email_status = 'pending' WHERE order_id = ? AND confirmation_email_status = 'sending' AND updated_at < datetime('now', '-10 minutes')")
        .bind(body.order_id).run();
      const result = await sendOrderConfirmationOnce(env, body.order_id);
      return json({ ok: result.sent, result: result.reason || "sent" }, result.sent ? 200 : 409);
    } catch { return json({ error: "Confirmation email could not be retried." }, 503); }
  }
  if (body.action !== "refund") return json({ error: "Unsupported order action." }, 400);
  if (!env.RAZORPAY_KEY_ID || !env.RAZORPAY_KEY_SECRET) return json({ error: "Payment provider is not configured." }, 503);
  try {
    const order = await env.DB.prepare("SELECT order_id, razorpay_payment_id, payment_status, refund_status FROM orders WHERE order_id = ?")
      .bind(body.order_id).first();
    if (!order || !order.razorpay_payment_id || !["paid", "partially_refunded"].includes(order.payment_status) || order.refund_status === "pending" || order.refund_status === "processed") {
      return json({ error: "This order is not eligible for a new full refund." }, 409);
    }
    const response = await fetch("https://api.razorpay.com/v1/payments/" + encodeURIComponent(order.razorpay_payment_id) + "/refund", {
      method: "POST",
      headers: { "Authorization": "Basic " + btoa(env.RAZORPAY_KEY_ID + ":" + env.RAZORPAY_KEY_SECRET), "Content-Type": "application/json" },
      body: JSON.stringify({ notes: { maison_order_id: order.order_id, reason: "Maison Évrand customer service refund" } }),
      signal: AbortSignal.timeout(20000),
    });
    const refund = await response.json();
    if (!response.ok || !refund.id) return json({ error: "Razorpay did not accept the refund request. Check the Razorpay dashboard before retrying." }, 502);
    await env.DB.prepare("UPDATE orders SET refund_status = 'pending', razorpay_refund_id = ?, updated_at = CURRENT_TIMESTAMP WHERE order_id = ?")
      .bind(refund.id, order.order_id).run();
    return json({ ok: true, refund_id: refund.id, status: refund.status || "pending" });
  } catch { return json({ error: "Refund status is uncertain. Check Razorpay before making another request." }, 503); }
}
