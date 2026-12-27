const SUPPORT_EMAIL = "maison.evrand.support@gmail.com";
function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[character]);
}
export async function sendOrderConfirmationOnce(env, orderId) {
  if (!env.RESEND_API_KEY || !env.RESEND_FROM_EMAIL) return { sent: false, reason: "email_not_configured" };
  const order = await env.DB.prepare(`SELECT order_id, customer_name, customer_email, items_json, amount_minor, currency, confirmation_email_status
    FROM orders WHERE order_id = ?`).bind(orderId).first();
  if (!order || order.confirmation_email_status === "sent") return { sent: false, reason: "already_sent_or_missing" };
  const claim = await env.DB.prepare(`UPDATE orders SET confirmation_email_status = 'sending', updated_at = CURRENT_TIMESTAMP
    WHERE order_id = ? AND confirmation_email_status IN ('pending', 'failed')`).bind(orderId).run();
  if (claim.meta?.changes !== 1) return { sent: false, reason: "already_in_progress" };
  let items = [];
  try { items = JSON.parse(order.items_json); } catch { items = []; }
  const rows = items.map(item => '<tr><td style="padding:10px 0;border-bottom:1px solid #ddd">' +
    escapeHtml(item.name) + ' — ' + escapeHtml(item.size) + ' / ' + escapeHtml(item.colour) +
    ' × ' + escapeHtml(item.quantity) + '</td></tr>').join("");
  const reference = escapeHtml(order.order_id);
  const total = new Intl.NumberFormat("en-US", { style: "currency", currency: order.currency }).format(order.amount_minor / 100);
  const html = '<div style="font-family:Arial,sans-serif;color:#222;max-width:600px;margin:auto;line-height:1.6">' +
    '<h1 style="font-family:Georgia,serif">Maison Évrand</h1><p>Thank you, ' + escapeHtml(order.customer_name) + '.</p>' +
    '<p>Your payment has been verified and your order recorded. Our team will check fulfilment availability and contact you with the next update.</p>' +
    '<p><strong>Order reference:</strong> ' + reference + '</p><table style="width:100%;border-collapse:collapse">' + rows +
    '</table><p><strong>Total paid:</strong> ' + escapeHtml(total) + '</p><p>For assistance, contact <a href="mailto:' +
    SUPPORT_EMAIL + '">' + SUPPORT_EMAIL + '</a>.</p></div>';
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { "Authorization": "Bearer " + env.RESEND_API_KEY, "Content-Type": "application/json",
        "Idempotency-Key": "maison-evrand-order-confirmation-" + order.order_id },
      body: JSON.stringify({ from: env.RESEND_FROM_EMAIL, to: [order.customer_email],  reply_to: SUPPORT_EMAIL,
        subject: "Maison Évrand — payment confirmed (" + order.order_id + ")", html }),
      signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) throw new Error("Email provider rejected the message");
    await env.DB.prepare("UPDATE orders SET confirmation_email_status = 'sent', confirmation_email_sent_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP WHERE order_id = ?")
      .bind(orderId).run();
    return { sent: true };
  } catch {
    await env.DB.prepare("UPDATE orders SET confirmation_email_status = 'failed', updated_at = CURRENT_TIMESTAMP WHERE order_id = ? AND confirmation_email_status = 'sending'")
      .bind(orderId).run();
    return { sent: false, reason: "delivery_failed" };
  }
}


export async function sendShippingUpdateOnce(env, orderId) {
  if (!env.RESEND_API_KEY || !env.RESEND_FROM_EMAIL) return { sent: false, reason: "email_not_configured" };
  const order = await env.DB.prepare(`SELECT order_id, customer_name, customer_email, tracking_number, tracking_url, shipping_email_status
    FROM orders WHERE order_id = ?`).bind(orderId).first();
  if (!order || !order.tracking_number || !order.tracking_url || order.shipping_email_status === "sent") {
    return { sent: false, reason: "tracking_missing_or_already_sent" };
  }
  const claim = await env.DB.prepare(`UPDATE orders SET shipping_email_status = 'sending', updated_at = CURRENT_TIMESTAMP
    WHERE order_id = ? AND tracking_number = ? AND tracking_url = ? AND shipping_email_status IN ('pending', 'failed')`)
    .bind(orderId, order.tracking_number, order.tracking_url).run();
  if (claim.meta?.changes !== 1) return { sent: false, reason: "already_in_progress" };
  const safeName = escapeHtml(order.customer_name);
  const safeId = escapeHtml(order.order_id);
  const safeNumber = escapeHtml(order.tracking_number);
  const safeUrl = escapeHtml(order.tracking_url);
  const html = '<div style="font-family:Arial,sans-serif;color:#222;max-width:600px;margin:auto;line-height:1.6">' +
    '<h1 style="font-family:Georgia,serif">Maison Évrand</h1><p>Dear ' + safeName + ',</p>' +
    '<p>Your Maison Évrand order has been marked as shipped.</p><p><strong>Order reference:</strong> ' + safeId +
    '</p><p><strong>Tracking number:</strong> ' + safeNumber + '</p><p><a href="' + safeUrl +
    '">Track your shipment</a></p><p>If the tracking page is not yet updated, please check again with your carrier shortly.</p>' +
    '<p>For assistance, contact <a href="mailto:' + SUPPORT_EMAIL + '">' + SUPPORT_EMAIL + '</a>.</p></div>';
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { "Authorization": "Bearer " + env.RESEND_API_KEY, "Content-Type": "application/json",
        "Idempotency-Key": "maison-evrand-shipping-update-" + order.order_id + "-" + order.tracking_number },
      body: JSON.stringify({ from: env.RESEND_FROM_EMAIL, to: [order.customer_email], reply_to: SUPPORT_EMAIL,
        subject: "Maison Évrand — your order has shipped (" + order.order_id + ")", html }),
      signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) throw new Error("Email provider rejected the message");
    await env.DB.prepare("UPDATE orders SET shipping_email_status = 'sent', shipping_email_sent_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP WHERE order_id = ?")
      .bind(orderId).run();
    return { sent: true };
  } catch {
    await env.DB.prepare("UPDATE orders SET shipping_email_status = 'failed', updated_at = CURRENT_TIMESTAMP WHERE order_id = ? AND shipping_email_status = 'sending'")
      .bind(orderId).run();
    return { sent: false, reason: "delivery_failed" };
  }
}


export async function sendEnquiryPaymentConfirmationOnce(env, enquiryId) {
  if (!env.RESEND_API_KEY || !env.RESEND_FROM_EMAIL) return { sent: false, reason: "email_not_configured" };
  const e = await env.DB.prepare("SELECT id, customer_name, customer_email, items_json, item_subtotal_minor, shipping_minor, final_total_minor, payment_confirmation_email_status FROM customer_enquiries WHERE id = ? AND payment_status = 'paid'").bind(enquiryId).first();
  if (!e || e.payment_confirmation_email_status === "sent") return { sent: false, reason: "already_sent_or_missing" };
  const claim = await env.DB.prepare("UPDATE customer_enquiries SET payment_confirmation_email_status = 'sending', updated_at = CURRENT_TIMESTAMP WHERE id = ? AND payment_status = 'paid' AND payment_confirmation_email_status IN ('pending', 'failed')").bind(enquiryId).run();
  if (claim.meta?.changes !== 1) return { sent: false, reason: "already_in_progress" };
  let items = []; try { items = JSON.parse(e.items_json); } catch {}
  const rows = items.map(i => '<tr><td style="padding:10px 0;border-bottom:1px solid #ddd">' + escapeHtml(i.name) + ' — ' + escapeHtml(i.size) + ' / ' + escapeHtml(i.colour) + ' × ' + escapeHtml(i.quantity) + '</td></tr>').join("");
  const money = n => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format((n || 0) / 100);
  const html = '<div style="font-family:Arial,sans-serif;color:#222;max-width:600px;margin:auto;line-height:1.6"><h1 style="font-family:Georgia,serif">Maison Évrand</h1><p>Thank you, ' + escapeHtml(e.customer_name) + '.</p><p>Your payment has been verified and your order request is confirmed. Our team will coordinate fulfilment and send tracking details once your parcel is dispatched.</p><p><strong>Reference:</strong> ' + escapeHtml(e.id) + '</p><table style="width:100%;border-collapse:collapse">' + rows + '</table><p><strong>Items:</strong> ' + money(e.item_subtotal_minor) + '<br><strong>Shipping:</strong> ' + money(e.shipping_minor) + '<br><strong>Total paid:</strong> ' + money(e.final_total_minor) + '</p><p>For assistance, contact <a href="mailto:' + SUPPORT_EMAIL + '">' + SUPPORT_EMAIL + '</a>. If this message is not in your inbox, please check Spam or Junk.</p></div>';
  try {
    const response = await fetch("https://api.resend.com/emails", { method: "POST", headers: { "Authorization": "Bearer " + env.RESEND_API_KEY, "Content-Type": "application/json", "Idempotency-Key": "maison-evrand-enquiry-payment-confirmation-" + e.id }, body: JSON.stringify({ from: env.RESEND_FROM_EMAIL, to: [e.customer_email], reply_to: SUPPORT_EMAIL, subject: "Maison Évrand — payment confirmed (" + e.id + ")", html }), signal: AbortSignal.timeout(15000) });
    if (!response.ok) throw new Error("Email provider rejected the message");
    await env.DB.prepare("UPDATE customer_enquiries SET payment_confirmation_email_status = 'sent', payment_confirmation_email_sent_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP WHERE id = ?").bind(enquiryId).run();
    return { sent: true };
  } catch {
    await env.DB.prepare("UPDATE customer_enquiries SET payment_confirmation_email_status = 'failed', updated_at = CURRENT_TIMESTAMP WHERE id = ? AND payment_confirmation_email_status = 'sending'").bind(enquiryId).run();
    return { sent: false, reason: "delivery_failed" };
  }
}

export async function sendEnquiryShippingUpdateOnce(env, enquiryId) {
  if (!env.RESEND_API_KEY || !env.RESEND_FROM_EMAIL) return { sent: false, reason: "email_not_configured" };
  const e = await env.DB.prepare("SELECT id, customer_name, customer_email, tracking_number, tracking_url, shipping_email_status FROM customer_enquiries WHERE id = ? AND payment_status = 'paid'").bind(enquiryId).first();
  if (!e || !e.tracking_number || !e.tracking_url || e.shipping_email_status === "sent") return { sent: false, reason: "tracking_missing_or_already_sent" };
  const claim = await env.DB.prepare("UPDATE customer_enquiries SET shipping_email_status = 'sending', updated_at = CURRENT_TIMESTAMP WHERE id = ? AND tracking_number = ? AND tracking_url = ? AND shipping_email_status IN ('pending', 'failed')").bind(enquiryId, e.tracking_number, e.tracking_url).run();
  if (claim.meta?.changes !== 1) return { sent: false, reason: "already_in_progress" };
  const html = '<div style="font-family:Arial,sans-serif;color:#222;max-width:600px;margin:auto;line-height:1.6"><h1 style="font-family:Georgia,serif">Maison Évrand</h1><p>Dear ' + escapeHtml(e.customer_name) + ',</p><p>Your Maison Évrand order has been dispatched.</p><p><strong>Reference:</strong> ' + escapeHtml(e.id) + '</p><p><strong>Tracking number:</strong> ' + escapeHtml(e.tracking_number) + '</p><p><a href="' + escapeHtml(e.tracking_url) + '">Track your shipment</a></p><p>If tracking is not yet updated, please check again with your carrier shortly.</p><p>For assistance, contact <a href="mailto:' + SUPPORT_EMAIL + '">' + SUPPORT_EMAIL + '</a>.</p></div>';
  try {
    const response = await fetch("https://api.resend.com/emails", { method: "POST", headers: { "Authorization": "Bearer " + env.RESEND_API_KEY, "Content-Type": "application/json", "Idempotency-Key": "maison-evrand-enquiry-shipping-update-" + e.id + "-" + e.tracking_number }, body: JSON.stringify({ from: env.RESEND_FROM_EMAIL, to: [e.customer_email], reply_to: SUPPORT_EMAIL, subject: "Maison Évrand — your order has shipped (" + e.id + ")", html }), signal: AbortSignal.timeout(15000) });
    if (!response.ok) throw new Error("Email provider rejected the message");
    await env.DB.prepare("UPDATE customer_enquiries SET shipping_email_status = 'sent', shipping_email_sent_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP WHERE id = ?").bind(enquiryId).run();
    return { sent: true };
  } catch {
    await env.DB.prepare("UPDATE customer_enquiries SET shipping_email_status = 'failed', updated_at = CURRENT_TIMESTAMP WHERE id = ? AND shipping_email_status = 'sending'").bind(enquiryId).run();
    return { sent: false, reason: "delivery_failed" };
  }
}
