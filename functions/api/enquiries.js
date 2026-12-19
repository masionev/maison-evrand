const SUPPORT_EMAIL = "sadiqclg2@gmail.com";
const CATALOG = {
  "blazer-001": { name: "European Blazer", price: 9999 },
  "trouser-001": { name: "Signature Tailored Trousers", price: 6999 },
  "suit-001": { name: "Signature Tailored Suit", price: 14999 },
};
const SIZES = new Set(["XS", "S", "M", "L", "XL", "XXL"]);
const COLOURS = new Set(["Black", "Midnight Navy", "Charcoal"]);
const COUNTRIES = new Set(["US", "GB", "CH", "NO", "IS", "AT", "BE", "BG", "HR", "CY", "CZ", "DK", "EE", "FI", "FR", "DE", "GR", "HU", "IE", "IT", "LV", "LT", "LU", "MT", "NL", "PL", "PT", "RO", "SK", "SI", "ES", "SE"]);
const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
});
const clean = (value, max) => typeof value === "string" ? value.trim().slice(0, max) : "";
const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, c => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
})[c]);
async function hashIp(value) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, "0")).join("");
}
async function notifySupport(env, enquiry) {
  if (!env.RESEND_API_KEY || !env.RESEND_FROM_EMAIL) {
    console.error("[enquiries] Support email not sent: Preview environment is missing " +
      [!env.RESEND_API_KEY ? "RESEND_API_KEY" : "", !env.RESEND_FROM_EMAIL ? "RESEND_FROM_EMAIL" : ""].filter(Boolean).join(" and ") + ".");
    return false;
  }
  const itemRows = enquiry.items.map(item =>
    "<li>" + escapeHtml(item.name) + " — " + escapeHtml(item.size) + " / " +
    escapeHtml(item.colour) + " × " + escapeHtml(item.quantity) + "</li>"
  ).join("");
  const address = [enquiry.address1, enquiry.address2, enquiry.city, enquiry.region, enquiry.postal, enquiry.country].filter(Boolean).map(escapeHtml).join("<br>");
  const html = "<div style='font-family:Arial,sans-serif;line-height:1.6;color:#222'>" +
    "<h2>New Maison Évrand order enquiry</h2><p><strong>Reference:</strong> " + escapeHtml(enquiry.id) + "</p>" +
    "<p><strong>Customer:</strong> " + escapeHtml(enquiry.name) + "<br><strong>Email:</strong> " + escapeHtml(enquiry.email) +
    "<br><strong>Phone:</strong> " + escapeHtml(enquiry.phone) + "</p><p><strong>Delivery destination:</strong><br>" + address +
    "</p><p><strong>Requested items:</strong></p><ul>" + itemRows + "</ul><p><strong>Items subtotal (tax excluded):</strong> " +
    escapeHtml((enquiry.subtotal / 100).toFixed(2)) + " USD</p><p>No payment has been taken. Verify supplier availability, delivery and final charges before sending payment instructions.</p></div>";
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { "Authorization": "Bearer " + env.RESEND_API_KEY, "Content-Type": "application/json",
        "Idempotency-Key": "maison-evrand-enquiry-" + enquiry.id },
      body: JSON.stringify({ from: env.RESEND_FROM_EMAIL, to: [SUPPORT_EMAIL], reply_to: enquiry.email,
        subject: "New order enquiry — " + enquiry.id, html }),
      signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) {
      const providerBody = await response.text().catch(() => "");
      // Log only the HTTP status and a bounded provider error; never log credentials or customer data.
      console.error("[enquiries] Resend rejected support notification. HTTP " + response.status +
        ". Provider response: " + providerBody.slice(0, 1000));
      return false;
    }
    return true;
  } catch (error) {
    console.error("[enquiries] Resend request failed: " +
      (error instanceof Error ? error.name + ": " + error.message : "Unknown network error"));
    return false;
  }
}
export async function onRequestPost({ request, env }) {
  const origin = request.headers.get("Origin");
  if (!origin || origin !== new URL(request.url).origin) return json({ error: "Request origin could not be verified." }, 403);
  if (!env.DB) return json({ error: "The enquiry service is temporarily unavailable. Please email maison.evrand.support@gmail.com." }, 503);
  if (!request.headers.get("content-type")?.includes("application/json")) return json({ error: "Send the enquiry as JSON." }, 415);
  const raw = await request.text();
  if (raw.length > 20000) return json({ error: "The enquiry is too large." }, 413);
  let body;
  try { body = JSON.parse(raw); } catch { return json({ error: "Please check your enquiry details." }, 400); }
  const c = body?.customer || {};
  const customer = {
    name: clean(c.name, 100), email: clean(c.email, 254).toLowerCase(), phone: clean(c.phone, 30),
    address1: clean(c.address1, 150), address2: clean(c.address2, 150), city: clean(c.city, 100),
    region: clean(c.region, 100), postal: clean(c.postal, 30), country: clean(c.country, 2).toUpperCase(),
  };
  if (customer.name.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customer.email) ||
      customer.phone.length < 7 || customer.address1.length < 3 || customer.city.length < 2 ||
      customer.postal.length < 2 || !COUNTRIES.has(customer.country)) {
    return json({ error: "Enter a valid name, email, phone number and complete delivery address in a supported country." }, 400);
  }
  if (!Array.isArray(body.items) || body.items.length < 1 || body.items.length > 10) return json({ error: "Your shopping bag is empty or contains too many items." }, 400);
  const items = [];
  let subtotal = 0;
  for (const line of body.items) {
    const product = CATALOG[line?.productId];
    const size = clean(line?.size, 5);
    const colour = clean(line?.colour, 30);
    const quantity = Number(line?.quantity);
    if (!product || !SIZES.has(size) || !COLOURS.has(colour) || !Number.isInteger(quantity) || quantity < 1 || quantity > 10) {
      return json({ error: "One or more selected items are invalid. Please check your bag." }, 400);
    }
    subtotal += product.price * quantity;
    items.push({ productId: line.productId, name: product.name, size, colour, quantity, unitPriceMinor: product.price });
  }
  if (!Number.isSafeInteger(subtotal) || subtotal <= 0 || subtotal > 2000000) return json({ error: "The enquiry total is outside the permitted range." }, 400);
  const ip = request.headers.get("CF-Connecting-IP");
  if (!ip) return json({ error: "We could not securely receive this enquiry. Please try again." }, 400);
  const ipHash = await hashIp(ip);
  try {
    await env.DB.prepare("DELETE FROM customer_enquiry_rate_limits WHERE created_at < datetime('now', '-2 days')").run();
    const recent = await env.DB.prepare("SELECT COUNT(*) AS total FROM customer_enquiry_rate_limits WHERE ip_hash = ? AND created_at >= datetime('now', '-1 day')")
      .bind(ipHash).first();
    if ((recent?.total || 0) >= 20) return json({ error: "For security, this address can submit up to 20 enquiries in 24 hours. Please try again later or contact maison.evrand.support@gmail.com." }, 429);
    await env.DB.prepare("INSERT INTO customer_enquiry_rate_limits (ip_hash) VALUES (?)").bind(ipHash).run();
  } catch { return json({ error: "The enquiry protection service is temporarily unavailable. Please try again later." }, 503); }

  const id = "ME-" + crypto.randomUUID().toUpperCase();
  const enquiry = { id, ...customer, items, subtotal };
  try {
    await env.DB.prepare(`INSERT INTO customer_enquiries (
      id, customer_name, customer_email, customer_phone, address_line1, address_line2,
      city, state_region, postal_code, country_code, items_json, item_subtotal_minor, currency
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'USD')`)
      .bind(id, customer.name, customer.email, customer.phone, customer.address1, customer.address2 || null,
        customer.city, customer.region || null, customer.postal, customer.country, JSON.stringify(items), subtotal).run();
  } catch {
    return json({ error: "We could not save your enquiry securely. Please email maison.evrand.support@gmail.com instead." }, 503);
  }
  const notified = await notifySupport(env, enquiry);
  await env.DB.prepare("UPDATE customer_enquiries SET support_email_status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?")
    .bind(notified ? "sent" : "failed", id).run();
  return json({ ok: true, enquiry_reference: id, support_notified: notified }, 201);
}
