const SUPPORT_EMAIL = "maison.evrand.support@gmail.com";
function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, character => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[character]);
}
function money(minor, currency) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency }).format(minor / 100);
}
function itemRows(items) {
  return items.map(item => '<tr><td style="padding:10px 0;border-bottom:1px solid #ddd">' +
    escapeHtml(item.name) + ' — ' + escapeHtml(item.size) + ' / ' + escapeHtml(item.colour) +
    ' × ' + escapeHtml(item.quantity) + '</td></tr>').join("");
}
async function sendEmail(env, order, kind, subject, html) {
  if (!env.RESEND_API_KEY || !env.RESEND_FROM_EMAIL) return { sent: false, reason: "email_not_configured" };
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { "Authorization": "Bearer " + env.RESEND_API_KEY, "Content-Type": "application/json",
        "Idempotency-Key": "maison-evrand-" + kind + "-" + order.order_id },
      body: JSON.stringify({ from: env.RESEND_FROM_EMAIL, to: [order.customer_email],
        reply_to: SUPPORT_EMAIL, subject, html }),
      signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) throw new Error("Email provider rejected the message");
    return { sent: true };
  } catch { return { sent: false, reason: "delivery_failed" }; }
}

export async function sendPaymentReceiptOnce(env, orderId) {
  if (!env.RESEND_API_KEY || !env.RESEND_FROM_EMAIL) return { sent: false, reason: "email_not_configured" };
  const order = await env.DB.prepare(`SELECT order_id, customer_name, customer_email, items_json, amount_minor,
    currency, payment_status, payment_receipt_email_status FROM orders WHERE order_id = ?`).bind(orderId).first();
  if (!order || order.payment_status !== "paid") return { sent: false, reason: "payment_not_verified" };
  if (order.payment_receipt_email_status === "sent") return { sent: false, reason: "already_sent" };
  const claim = await env.DB.prepare(`UPDATE orders SET payment_receipt_email_status = 'sending', updated_at = CURRENT_TIMESTAMP
    WHERE order_id = ? AND payment_status = 'paid' AND payment_receipt_email_status IN ('pending', 'failed')`).bind(orderId).run();
  if (claim.meta?.changes !== 1) return { sent: false, reason: "already_in_progress" };
  let items = [];
  try { items = JSON.parse(order.items_json); } catch {}
  const html = '<div style="font-family:Arial,sans-serif;color:#222;max-width:600px;margin:auto;line-height:1.6">' +
    '<h1 style="font-family:Georgia,serif">Maison Évrand</h1><p>Dear ' + escapeHtml(order.customer_name) + ',</p>' +
    '<h2>Payment received</h2><p>Your payment has been successfully verified. Your order is now awaiting our fulfilment review.</p>' +
    '<p><strong>Order reference:</strong> ' + escapeHtml(order.order_id) + '</p><table style="width:100%;border-collapse:collapse">' + itemRows(items) + '</table>' +
    '<p><strong>Total paid:</strong> ' + escapeHtml(money(order.amount_minor, order.currency)) + '</p>' +
    '<p>We will review supplier availability and send your order confirmation within 24–48 hours. This email confirms payment receipt; it is not yet the fulfilment confirmation.</p>' +
    '<p>For assistance, contact <a href="mailto:' + SUPPORT_EMAIL + '">' + SUPPORT_EMAIL + '</a>.</p></div>';
  const result = await sendEmail(env, order, "payment-receipt", "Maison Évrand — payment received (" + order.order_id + ")", html);
  if (result.sent) {
    await env.DB.prepare("UPDATE orders SET payment_receipt_email_status = 'sent', payment_receipt_email_sent_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP WHERE order_id = ?").bind(orderId).run();
    return result;
  }
  await env.DB.prepare("UPDATE orders SET payment_receipt_email_status = 'failed', updated_at = CURRENT_TIMESTAMP WHERE order_id = ? AND payment_receipt_email_status = 'sending'").bind(orderId).run();
  return result;
}

export async function sendOrderConfirmationOnce(env, orderId) {
  if (!env.RESEND_API_KEY || !env.RESEND_FROM_EMAIL) return { sent: false, reason: "email_not_configured" };
  const order = await env.DB.prepare(`SELECT order_id, customer_name, customer_email, items_json, amount_minor,
    currency, admin_approved_at, order_confirmation_email_status FROM orders WHERE order_id = ?`).bind(orderId).first();
  if (!order || !order.admin_approved_at) return { sent: false, reason: "admin_approval_required" };
  if (order.order_confirmation_email_status === "sent") return { sent: false, reason: "already_sent" };
  const claim = await env.DB.prepare(`UPDATE orders SET order_confirmation_email_status = 'sending', updated_at = CURRENT_TIMESTAMP
    WHERE order_id = ? AND admin_approved_at IS NOT NULL AND order_confirmation_email_status IN ('pending', 'failed')`).bind(orderId).run();
  if (claim.meta?.changes !== 1) return { sent: false, reason: "already_in_progress" };
  let items = [];
  try { items = JSON.parse(order.items_json); } catch {}
  const html = '<div style="font-family:Arial,sans-serif;color:#222;max-width:600px;margin:auto;line-height:1.6">' +
    '<h1 style="font-family:Georgia,serif">Maison Évrand</h1><p>Dear ' + escapeHtml(order.customer_name) + ',</p>' +
    '<h2>Your order is confirmed</h2><p>We have reviewed your order and confirmed fulfilment availability. Your order is now being prepared.</p>' +
    '<p><strong>Order reference:</strong> ' + escapeHtml(order.order_id) + '</p><table style="width:100%;border-collapse:collapse">' + itemRows(items) + '</table>' +
    '<p><strong>Total paid:</strong> ' + escapeHtml(money(order.amount_minor, order.currency)) + '</p>' +
    '<p>We will email your tracking details as soon as your order has been dispatched.</p>' +
    '<p>For assistance, contact <a href="mailto:' + SUPPORT_EMAIL + '">' + SUPPORT_EMAIL + '</a>.</p></div>';
  const result = await sendEmail(env, order, "order-confirmation", "Maison Évrand — your order is confirmed (" + order.order_id + ")", html);
  if (result.sent) {
    await env.DB.prepare("UPDATE orders SET order_confirmation_email_status = 'sent', order_confirmation_email_sent_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP WHERE order_id = ?").bind(orderId).run();
    return result;
  }
  await env.DB.prepare("UPDATE orders SET order_confirmation_email_status = 'failed', updated_at = CURRENT_TIMESTAMP WHERE order_id = ? AND order_confirmation_email_status = 'sending'").bind(orderId).run();
  return result;
}

export async function sendShippingUpdateOnce(env, orderId) {
  if (!env.RESEND_API_KEY || !env.RESEND_FROM_EMAIL) return { sent: false, reason: "email_not_configured" };
  const order = await env.DB.prepare(`SELECT order_id, customer_name, customer_email, carrier_name, tracking_number,
    tracking_url, shipping_email_status FROM orders WHERE order_id = ?`).bind(orderId).first();
  if (!order || !order.carrier_name || !order.tracking_number || !order.tracking_url || order.shipping_email_status === "sent") {
    return { sent: false, reason: "tracking_missing_or_already_sent" };
  }
  const claim = await env.DB.prepare(`UPDATE orders SET shipping_email_status = 'sending', updated_at = CURRENT_TIMESTAMP
    WHERE order_id = ? AND carrier_name = ? AND tracking_number = ? AND tracking_url = ? AND shipping_email_status IN ('pending', 'failed')`)
    .bind(orderId, order.carrier_name, order.tracking_number, order.tracking_url).run();
  if (claim.meta?.changes !== 1) return { sent: false, reason: "already_in_progress" };
  const html = '<div style="font-family:Arial,sans-serif;color:#222;max-width:600px;margin:auto;line-height:1.6">' +
    '<h1 style="font-family:Georgia,serif">Maison Évrand</h1><p>Dear ' + escapeHtml(order.customer_name) + ',</p>' +
    '<h2>Your order has shipped</h2><p><strong>Order reference:</strong> ' + escapeHtml(order.order_id) +
    '</p><p><strong>Carrier:</strong> ' + escapeHtml(order.carrier_name) +
    '</p><p><strong>Tracking number:</strong> ' + escapeHtml(order.tracking_number) +
    '</p><p><a href="' + escapeHtml(order.tracking_url) + '">Track your shipment</a></p>' +
    '<p>If the carrier page is not yet updated, please check again shortly.</p>' +
    '<p>For assistance, contact <a href="mailto:' + SUPPORT_EMAIL + '">' + SUPPORT_EMAIL + '</a>.</p></div>';
  const result = await sendEmail(env, order, "shipping-update-" + order.tracking_number, "Maison Évrand — your order has shipped (" + order.order_id + ")", html);
  if (result.sent) {
    await env.DB.prepare("UPDATE orders SET shipping_email_status = 'sent', shipping_email_sent_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP WHERE order_id = ?").bind(orderId).run();
    return result;
  }
  await env.DB.prepare("UPDATE orders SET shipping_email_status = 'failed', updated_at = CURRENT_TIMESTAMP WHERE order_id = ? AND shipping_email_status = 'sending'").bind(orderId).run();
  return result;
}
