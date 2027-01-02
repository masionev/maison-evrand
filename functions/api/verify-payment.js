import { sendOrderConfirmationOnce } from "../_shared/order-email.js";
function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });
}
function equalHex(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
async function hmacHex(secret, message) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const signature = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(message));
  return Array.from(new Uint8Array(signature), byte => byte.toString(16).padStart(2, "0")).join("");
}
export async function onRequestPost({ request, env }) {
  const origin = request.headers.get("Origin");
  if (!origin || origin !== new URL(request.url).origin) return json({ error: "Request origin could not be verified." }, 403);
  if (!env.DB || !env.RAZORPAY_KEY_ID || !env.RAZORPAY_KEY_SECRET) return json({ error: "Payment verification is temporarily unavailable." }, 503);
  const raw = await request.text();
  if (raw.length > 8000) return json({ error: "Payment confirmation is too large." }, 413);
  let body;
  try { body = JSON.parse(raw); } catch { return json({ error: "Invalid payment confirmation." }, 400); }
  const orderId = typeof body?.razorpay_order_id === "string" ? body.razorpay_order_id : "";
  const paymentId = typeof body?.razorpay_payment_id === "string" ? body.razorpay_payment_id : "";
  const signature = typeof body?.razorpay_signature === "string" ? body.razorpay_signature.toLowerCase() : "";
  if (!/^order_[A-Za-z0-9]+$/.test(orderId) || !/^pay_[A-Za-z0-9]+$/.test(paymentId) || !/^[a-f0-9]{64}$/.test(signature)) {
    return json({ error: "The payment confirmation details are invalid." }, 400);
  }
  try {
    const order = await env.DB.prepare("SELECT order_id, razorpay_order_id, razorpay_payment_id, amount_minor, currency, payment_status FROM orders WHERE razorpay_order_id = ?")
      .bind(orderId).first();
    if (!order) return json({ error: "We could not match this payment to an order." }, 404);
    if (order.payment_status === "paid") {
      if (order.razorpay_payment_id !== paymentId) return json({ error: "This order has already been paid using a different payment." }, 409);
      await sendOrderConfirmationOnce(env, order.order_id);
      return json({ ok: true, order_reference: order.order_id });
    }
    const expected = await hmacHex(env.RAZORPAY_KEY_SECRET, orderId + "|" + paymentId);
    if (!equalHex(expected, signature)) return json({ error: "Payment verification failed. Please contact customer support before retrying payment." }, 400);
    const auth = "Basic " + btoa(env.RAZORPAY_KEY_ID + ":" + env.RAZORPAY_KEY_SECRET);
    let paymentResponse = await fetch("https://api.razorpay.com/v1/payments/" + encodeURIComponent(paymentId), {
      headers: { "Authorization": auth }, signal: AbortSignal.timeout(20000),
    });
    let payment = await paymentResponse.json();
    if (!paymentResponse.ok || payment.order_id !== orderId || payment.amount !== order.amount_minor || payment.currency !== order.currency) {
      return json({ error: "The payment provider could not confirm the payment details. Please contact customer support; do not pay again yet." }, 502);
    }
    if (payment.status === "authorized") {
      paymentResponse = await fetch("https://api.razorpay.com/v1/payments/" + encodeURIComponent(paymentId) + "/capture", {
        method: "POST",
        headers: { "Authorization": auth, "Content-Type": "application/json" },
        body: JSON.stringify({ amount: order.amount_minor, currency: order.currency }),
        signal: AbortSignal.timeout(20000),
      });
      payment = await paymentResponse.json();
    }
    if (!paymentResponse.ok || payment.status !== "captured" || payment.order_id !== orderId || payment.amount !== order.amount_minor || payment.currency !== order.currency) {
      return json({ error: "Your payment is not yet confirmed as captured. Please contact customer support before attempting another payment." }, 409);
    }
    const update = await env.DB.prepare("UPDATE orders SET razorpay_payment_id = ?, payment_status = 'paid', updated_at = CURRENT_TIMESTAMP WHERE order_id = ? AND payment_status IN ('created', 'failed') AND (razorpay_payment_id IS NULL OR razorpay_payment_id = ?)")
      .bind(paymentId, order.order_id, paymentId).run();
    if (!update.meta || update.meta.changes !== 1) {
      const latest = await env.DB.prepare("SELECT razorpay_payment_id, payment_status FROM orders WHERE order_id = ?").bind(order.order_id).first();
      if (latest?.payment_status !== "paid" || latest.razorpay_payment_id !== paymentId) {
        return json({ error: "Payment was captured but the order record needs assistance. Contact customer support and quote your Razorpay payment ID." }, 503);
      }
    }
    await sendOrderConfirmationOnce(env, order.order_id);
    return json({ ok: true, order_reference: order.order_id });
  } catch {
    return json({ error: "We could not complete payment verification. If your bank shows a debit, do not pay again; contact customer support." }, 503);
  }
}
