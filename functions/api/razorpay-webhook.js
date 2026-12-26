import { sendOrderConfirmationOnce, sendEnquiryPaymentReceiptOnce } from "../_shared/order-email.js";
function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
}
async function hmacHex(secret, message) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const signature = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(message));
  return Array.from(new Uint8Array(signature), byte => byte.toString(16).padStart(2, "0")).join("");
}
function constantTimeEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
export async function onRequestPost({ request, env }) {
  if (!env.DB || !env.RAZORPAY_WEBHOOK_SECRET) return json({ error: "Webhook is not configured." }, 503);
  const raw = await request.text();
  if (raw.length > 256000) return json({ error: "Payload too large." }, 413);
  const signature = request.headers.get("x-razorpay-signature") || "";
  const expected = await hmacHex(env.RAZORPAY_WEBHOOK_SECRET, raw);
  if (!constantTimeEqual(expected, signature.toLowerCase())) return json({ error: "Invalid webhook signature." }, 401);
  let event;
  try { event = JSON.parse(raw); } catch { return json({ error: "Invalid JSON." }, 400); }
  try {
    if (event.event === "payment_link.paid") {
      const link = event.payload?.payment_link?.entity;
      const payment = event.payload?.payment?.entity;
      if (link?.reference_id && link?.id && link.status === "paid" && link.currency === "USD" &&
          payment?.id && payment.status === "captured" && payment.payment_link_id === link.id) {
        const enquiry = await env.DB.prepare("SELECT id, final_total_minor, payment_status FROM customer_enquiries WHERE id = ? AND razorpay_payment_link_id = ?")
          .bind(link.reference_id, link.id).first();
        if (enquiry && Number(link.amount) === enquiry.final_total_minor &&
            Number(link.amount_paid) === enquiry.final_total_minor &&
            payment.amount === enquiry.final_total_minor && payment.currency === "USD") {
          await env.DB.prepare("UPDATE customer_enquiries SET payment_status = 'paid', razorpay_payment_id = ?, paid_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND payment_status = 'link_created'")
            .bind(payment.id, enquiry.id).run();
          const saved = await env.DB.prepare("SELECT payment_status, razorpay_payment_id FROM customer_enquiries WHERE id = ?")
            .bind(enquiry.id).first();
          if (saved?.payment_status === "paid" && saved.razorpay_payment_id === payment.id) {
            await sendEnquiryPaymentReceiptOnce(env, enquiry.id);
          }
        }
      }
    } else if (event.event === "payment.captured" || event.event === "payment.failed") {
      const payment = event.payload?.payment?.entity;
      if (!payment?.order_id || !payment?.id) return json({ received: true });
      const order = await env.DB.prepare("SELECT order_id, amount_minor, currency FROM orders WHERE razorpay_order_id = ?")
        .bind(payment.order_id).first();
      if (!order || payment.amount !== order.amount_minor || payment.currency !== order.currency) return json({ received: true });
      if (event.event === "payment.captured" && payment.status === "captured") {
        await env.DB.prepare("UPDATE orders SET razorpay_payment_id = ?, payment_status = 'paid', updated_at = CURRENT_TIMESTAMP WHERE order_id = ? AND payment_status IN ('created', 'failed') AND (razorpay_payment_id IS NULL OR razorpay_payment_id = ?)")
          .bind(payment.id, order.order_id, payment.id).run();
        const saved = await env.DB.prepare("SELECT payment_status, razorpay_payment_id FROM orders WHERE order_id = ?").bind(order.order_id).first();
        if (saved?.payment_status === "paid" && saved.razorpay_payment_id === payment.id) await sendOrderConfirmationOnce(env, order.order_id);
      } else if (event.event === "payment.failed") {
        await env.DB.prepare("UPDATE orders SET payment_status = 'failed', updated_at = CURRENT_TIMESTAMP WHERE order_id = ? AND payment_status = 'created'")
          .bind(order.order_id).run();
      }
    } else if (event.event === "refund.processed" || event.event === "refund.failed") {
      const refund = event.payload?.refund?.entity;
      if (refund?.payment_id && refund?.id) {
        const order = await env.DB.prepare("SELECT order_id FROM orders WHERE razorpay_payment_id = ?")
          .bind(refund.payment_id).first();
        if (order) {
          const status = event.event === "refund.processed" && refund.status === "processed" ? "processed" : "failed";
          const amount = Number(refund.amount || 0);
          if (!Number.isSafeInteger(amount) || amount <= 0) return json({ received: true });
          // Upsert by provider refund ID: repeated/out-of-order webhook deliveries
          // update one record rather than adding the same refund more than once.
          await env.DB.prepare(`INSERT INTO refund_events (refund_id, order_id, amount_minor, status)
            VALUES (?, ?, ?, ?)
            ON CONFLICT(refund_id) DO UPDATE SET
              order_id = excluded.order_id,
              amount_minor = excluded.amount_minor,
              status = CASE
                WHEN refund_events.status = 'processed' THEN 'processed'
                WHEN excluded.status = 'processed' THEN 'processed'
                ELSE excluded.status END,
              updated_at = CURRENT_TIMESTAMP`)
            .bind(refund.id, order.order_id, amount, status).run();
          await env.DB.prepare(`UPDATE orders SET
            razorpay_refund_id = ?,
            refunded_amount_minor = (SELECT COALESCE(SUM(amount_minor), 0) FROM refund_events WHERE order_id = ? AND status = 'processed'),
            refund_status = CASE
              WHEN EXISTS (SELECT 1 FROM refund_events WHERE order_id = ? AND status = 'pending') THEN 'pending'
              WHEN EXISTS (SELECT 1 FROM refund_events WHERE order_id = ? AND status = 'failed') THEN 'failed'
              WHEN EXISTS (SELECT 1 FROM refund_events WHERE order_id = ? AND status = 'processed') THEN 'processed'
              ELSE 'none' END,
            payment_status = CASE
              WHEN (SELECT COALESCE(SUM(amount_minor), 0) FROM refund_events WHERE order_id = ? AND status = 'processed') >= amount_minor THEN 'refunded'
              WHEN (SELECT COALESCE(SUM(amount_minor), 0) FROM refund_events WHERE order_id = ? AND status = 'processed') > 0 THEN 'partially_refunded'
              ELSE payment_status END,
            updated_at = CURRENT_TIMESTAMP
            WHERE order_id = ?`)
            .bind(refund.id, order.order_id, order.order_id, order.order_id, order.order_id, order.order_id, order.order_id, order.order_id).run();
        }
      }
    }
    return json({ received: true });
  } catch {
    return json({ error: "Webhook processing failed; provider may retry." }, 500);
  }
}
