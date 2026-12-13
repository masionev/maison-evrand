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
      body: JSON.stringify({ from: env.RESEND_FROM_EMAIL, to: [order.customer_email], cc: ["maison.evrand@gmail.com"], reply_to: SUPPORT_EMAIL,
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
