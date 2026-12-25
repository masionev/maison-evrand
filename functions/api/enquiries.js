const CATALOG = {
  "blazer-001": { name: "European Blazer", price: 11999, sizes: ["XS", "S", "M", "L", "XL", "2XL", "3XL", "4XL", "5XL"] },
  "trouser-001": { name: "Signature Tailored Trousers", price: 8499, sizes: ["2XS", "XS", "S", "M", "L", "XL", "2XL", "3XL", "4XL"] },
  "suit-001": { name: "Signature Tailored Suit", price: 17999, sizes: ["S", "M", "L", "XL", "2XL", "3XL", "4XL", "5XL", "6XL"] },
};
const SIZES = new Set(["2XS", "XS", "S", "M", "L", "XL", "2XL", "3XL", "4XL", "5XL", "6XL"]);
const COLOURS = new Set(["Black", "Midnight Navy", "Charcoal"]);
const COUNTRIES = new Set(["US", "GB", "CH", "NO", "IS", "AT", "BE", "BG", "HR", "CY", "CZ", "DK", "EE", "FI", "FR", "DE", "GR", "HU", "IE", "IT", "LV", "LT", "LU", "MT", "NL", "PL", "PT", "RO", "SK", "SI", "ES", "SE"]);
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
    if (!product || !product.sizes.includes(size) || !SIZES.has(size) || !COLOURS.has(colour) || !Number.isInteger(quantity) || quantity < 1 || quantity > 10) {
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
  // The migration's support_email_status constraint only permits pending,
  // sent or failed. Leave its default untouched: no email is sent here.
  return json({ ok: true, enquiry_reference: id, support_notified: false, email_status: "not_sent" }, 201);
}
