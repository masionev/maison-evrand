import { sendPaymentReceiptOnce, sendOrderConfirmationOnce, sendShippingUpdateOnce } from "../../_shared/order-email.js";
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
      refund_status, confirmation_email_status, confirmation_email_sent_at,
      payment_receipt_email_status, payment_receipt_email_sent_at, order_confirmation_email_status,
      order_confirmation_email_sent_at, confirmation_due_at, admin_approved_at, admin_approved_by,
      carrier_name, tracking_number, tracking_url, shipping_email_status, shipping_email_sent_at, created_at, updated_at
      FROM orders ORDER BY created_at DESC LIMIT ?`).bind(limit).all();
    return json({ orders: result.results || [] });
  } catch { return json({ error: "Order records are unavailable. Confirm the latest D1 migration has been applied." }, 503); }
}
export async function onRequestPatch({ request, env }) {
  if (!authorized(request, env)) return json({ error: "Unauthorized." }, 401);
  let body;
  try { body = await request.json(); } catch { return json({ error: "Invalid request." }, 400); }
  if (typeof body?.order_id !== "string") return json({ error: "Invalid order reference." }, 400);
  try {
    if (body.action === "set_tracking") {
      const carrierName = typeof body.carrier_name === "string" ? body.carrier_name.trim().slice(0, 60) : "";
      const trackingNumber = typeof body.tracking_number === "string" ? body.tracking_number.trim().slice(0, 100) : "";
      let trackingUrl;
      try { trackingUrl = new URL(body.tracking_url); } catch { return json({ error: "Enter a valid carrier tracking URL." }, 400); }
      if (carrierName.length < 2 || !trackingNumber || trackingUrl.protocol !== "https:" || trackingUrl.username || trackingUrl.password) {
        return json({ error: "Enter the carrier name, tracking number and secure HTTPS tracking URL." }, 400);
      }
      const existing = await env.DB.prepare("SELECT tracking_number, tracking_url, carrier_name, shipping_email_status, admin_approved_at FROM orders WHERE order_id = ? AND payment_status IN ('paid', 'partially_refunded')")
        .bind(body.order_id).first();
      if (!existing) return json({ error: "Paid order not found." }, 404);
      if (!existing.admin_approved_at) return json({ error: "Approve and confirm this order before adding dispatch tracking." }, 409);
      const changed = existing.tracking_number !== trackingNumber || existing.tracking_url !== trackingUrl.toString() || existing.carrier_name !== carrierName;
      if (changed && existing.shipping_email_status === "sent") {
        return json({ error: "A shipping email has already been sent for this order. Contact support before changing dispatched tracking details." }, 409);
      }
      const result = await env.DB.prepare(`UPDATE orders SET carrier_name = ?, tracking_number = ?, tracking_url = ?,
        fulfilment_status = 'shipped', shipping_email_status = CASE WHEN ? = 1 THEN 'pending' ELSE shipping_email_status END,
        updated_at = CURRENT_TIMESTAMP WHERE order_id = ? AND payment_status IN ('paid', 'partially_refunded') AND admin_approved_at IS NOT NULL`)
        .bind(carrierName, trackingNumber, trackingUrl.toString(), changed ? 1 : 0, body.order_id).run();
      if (result.meta?.changes !== 1) return json({ error: "Tracking was not saved." }, 409);
      const email = await sendShippingUpdateOnce(env, body.order_id);
      return json({ ok: true, email_sent: email.sent, email_status: email.reason || "sent" });
    }
    if (!ALLOWED_FULFILMENT.has(body?.fulfilment_status)) return json({ error: "Invalid order status." }, 400);
    const result = await env.DB.prepare("UPDATE orders SET fulfilment_status = ?, updated_at = CURRENT_TIMESTAMP WHERE order_id = ? AND payment_status IN ('paid', 'partially_refunded')")
      .bind(body.fulfilment_status, body.order_id).run();
    if (result.meta?.changes !== 1) return json({ error: "Paid order not found or status unchanged." }, 404);
    return json({ ok: true });
  } catch { return json({ error: "Order status or tracking could not be updated. Confirm the tracking migration is installed." }, 503); }
}
export async function onRequestPost({ request, env }) {
  if (!authorized(request, env)) return json({ error: "Unauthorized." }, 401);
  let body;
  try { body = await request.json(); } catch { return json({ error: "Invalid request." }, 400); }
  if (typeof body?.order_id !== "string" || typeof body?.action !== "string") return json({ error: "Order reference and action are required." }, 400);
  if (body.action === "retry_payment_receipt_email") {
    try {
      await env.DB.prepare("UPDATE orders SET payment_receipt_email_status = 'pending' WHERE order_id = ? AND payment_status = 'paid' AND payment_receipt_email_status = 'sending' AND updated_at < datetime('now', '-10 minutes')")
        .bind(body.order_id).run();
      const result = await sendPaymentReceiptOnce(env, body.order_id);
      return json({ ok: result.sent, result: result.reason || "sent" }, result.sent ? 200 : 409);
    } catch { return json({ error: "Payment receipt email could not be retried." }, 503); }
  }
  if (body.action === "approve_order") {
    try {
      const updated = await env.DB.prepare(`UPDATE orders SET
        admin_approved_at = COALESCE(admin_approved_at, CURRENT_TIMESTAMP),
        admin_approved_by = COALESCE(admin_approved_by, 'HQ admin'),
        fulfilment_status = CASE WHEN fulfilment_status = 'pending' THEN 'availability_check' ELSE fulfilment_status END,
        updated_at = CURRENT_TIMESTAMP
        WHERE order_id = ? AND payment_status = 'paid'`).bind(body.order_id).run();
      if (updated.meta?.changes !== 1) return json({ error: "Only a successfully paid order can be approved." }, 409);
      const email = await sendOrderConfirmationOnce(env, body.order_id);
      return json({ ok: true, approved: true, email_sent: email.sent, email_status: email.reason || "sent" });
    } catch { return json({ error: "The order could not be approved or its confirmation email could not be processed." }, 503); }
  }
  if (body.action === "retry_order_confirmation_email") {
    try {
      await env.DB.prepare("UPDATE orders SET order_confirmation_email_status = 'pending' WHERE order_id = ? AND admin_approved_at IS NOT NULL AND order_confirmation_email_status = 'sending' AND updated_at < datetime('now', '-10 minutes')")
        .bind(body.order_id).run();
      const result = await sendOrderConfirmationOnce(env, body.order_id);
      return json({ ok: result.sent, result: result.reason || "sent" }, result.sent ? 200 : 409);
    } catch { return json({ error: "Order confirmation email could not be retried." }, 503); }
  }
  if (body.action !== "refund") return json({ error: "Unsupported order action." }, 400);
  if (!env.RAZORPAY_KEY_ID || !env.RAZORPAY_KEY_SECRET) return json({ error: "Payment provider is not configured." }, 503);
  try {
    // Reserve the refund before contacting Razorpay. The conditional update
    // prevents two concurrent admin requests from creating duplicate refunds.
    const reservation = await env.DB.prepare(`UPDATE orders SET refund_status = 'pending', updated_at = CURRENT_TIMESTAMP
      WHERE order_id = ? AND razorpay_payment_id IS NOT NULL
      AND payment_status IN ('paid', 'partially_refunded')
      AND refund_status IN ('none', 'failed')`).bind(body.order_id).run();
    if (reservation.meta?.changes !== 1) {
      return json({ error: "This order is not eligible for a new refund, or another refund request is already being processed. Check Razorpay before retrying." }, 409);
    }
    const order = await env.DB.prepare("SELECT order_id, razorpay_payment_id FROM orders WHERE order_id = ?")
      .bind(body.order_id).first();
    if (!order?.razorpay_payment_id) {
      await env.DB.prepare("UPDATE orders SET refund_status = 'failed', updated_at = CURRENT_TIMESTAMP WHERE order_id = ? AND refund_status = 'pending'")
        .bind(body.order_id).run();
      return json({ error: "The order has no verified payment to refund." }, 409);
    }
    let response;
    try {
      response = await fetch("https://api.razorpay.com/v1/payments/" + encodeURIComponent(order.razorpay_payment_id) + "/refund", {
        method: "POST",
        headers: { "Authorization": "Basic " + btoa(env.RAZORPAY_KEY_ID + ":" + env.RAZORPAY_KEY_SECRET), "Content-Type": "application/json" },
        body: JSON.stringify({ notes: { maison_order_id: order.order_id, reason: "Maison Évrand customer service refund" } }),
        signal: AbortSignal.timeout(20000),
      });
    } catch {
      // Network outcome is uncertain: keep the reservation pending. An operator
      // must check Razorpay before retrying, to avoid issuing a duplicate refund.
      return json({ error: "Refund outcome is uncertain. The order is locked against another refund request; check Razorpay before retrying." }, 503);
    }
    const refund = await response.json().catch(() => ({}));
    if (!response.ok || !refund.id) {
      await env.DB.prepare("UPDATE orders SET refund_status = 'failed', updated_at = CURRENT_TIMESTAMP WHERE order_id = ? AND refund_status = 'pending'")
        .bind(order.order_id).run();
      return json({ error: "Razorpay rejected the refund request. Check the Razorpay dashboard before retrying." }, 502);
    }
    const refundStatus = refund.status === "processed" ? "processed" : refund.status === "failed" ? "failed" : "pending";
    const refundAmount = Number(refund.amount || 0);
    if (!Number.isSafeInteger(refundAmount) || refundAmount <= 0) {
      // Provider returned an ID but an unusable amount. Keep the order locked
      // until the signed webhook reconciles the authoritative refund record.
      return json({ error: "Razorpay returned a refund reference that needs reconciliation. Do not retry; check the Razorpay dashboard." }, 503);
    }
    await env.DB.prepare(`INSERT INTO refund_events (refund_id, order_id, amount_minor, status)
      VALUES (?, ?, ?, ?)
      ON CONFLICT(refund_id) DO UPDATE SET
        status = CASE WHEN refund_events.status = 'processed' THEN 'processed'
          WHEN excluded.status = 'processed' THEN 'processed' ELSE excluded.status END,
        amount_minor = excluded.amount_minor,
        updated_at = CURRENT_TIMESTAMP`)
      .bind(refund.id, order.order_id, refundAmount, refundStatus).run();
    await env.DB.prepare("UPDATE orders SET razorpay_refund_id = ?, refund_status = ?, updated_at = CURRENT_TIMESTAMP WHERE order_id = ?")
      .bind(refund.id, refundStatus, order.order_id).run();
    return json({ ok: true, refund_id: refund.id, status: refund.status || "pending" });
  } catch { return json({ error: "Refund status is uncertain. Check Razorpay before making another request." }, 503); }
}
