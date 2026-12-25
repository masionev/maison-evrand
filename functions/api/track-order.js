const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
});
const clean = (value, max) => typeof value === "string" ? value.trim().slice(0, max) : "";
async function hashIp(value) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, "0")).join("");
}
export async function onRequestPost({ request, env }) {
  const origin = request.headers.get("Origin");
  if (!origin || origin !== new URL(request.url).origin) return json({ error: "Request origin could not be verified." }, 403);
  if (!env.DB) return json({ error: "Order tracking is temporarily unavailable." }, 503);
  if (!request.headers.get("content-type")?.includes("application/json")) return json({ error: "Send the lookup as JSON." }, 415);
  const raw = await request.text();
  if (raw.length > 3000) return json({ error: "Invalid lookup." }, 413);
  let body;
  try { body = JSON.parse(raw); } catch { return json({ error: "Enter your order reference and email address." }, 400); }
  const orderId = clean(body?.order_id, 80);
  const email = clean(body?.email, 254).toLowerCase();
  if (!/^ME-[A-F0-9-]{36}$/i.test(orderId) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return json({ error: "Enter a valid order reference and email address." }, 400);
  }
  const ip = request.headers.get("CF-Connecting-IP");
  if (!ip) return json({ error: "We could not securely process this lookup. Please try again." }, 400);
  const ipHash = await hashIp(ip);
  try {
    await env.DB.prepare("DELETE FROM order_tracking_rate_limits WHERE created_at < datetime('now', '-2 days')").run();
    const recent = await env.DB.prepare("SELECT COUNT(*) AS total FROM order_tracking_rate_limits WHERE ip_hash = ? AND created_at >= datetime('now', '-15 minutes')").bind(ipHash).first();
    if ((recent?.total || 0) >= 10) return json({ error: "Too many lookup attempts. Please wait 15 minutes and try again." }, 429);
    await env.DB.prepare("INSERT INTO order_tracking_rate_limits (ip_hash) VALUES (?)").bind(ipHash).run();
    const order = await env.DB.prepare(`SELECT order_id, payment_status, fulfilment_status, tracking_number, tracking_url, created_at
      FROM orders WHERE order_id = ? AND lower(customer_email) = ? LIMIT 1`).bind(orderId, email).first();
    if (!order) return json({ error: "We couldn't find an order matching those details. Check your reference and email, or contact customer support." }, 404);
    return json({ ok: true, order: {
      order_id: order.order_id,
      payment_status: order.payment_status,
      fulfilment_status: order.fulfilment_status,
      tracking_number: order.tracking_number || null,
      tracking_url: order.tracking_url || null,
      placed_at: order.created_at,
    } });
  } catch {
    return json({ error: "Order tracking is not ready yet. Please contact maison.evrand.support@gmail.com." }, 503);
  }
}
