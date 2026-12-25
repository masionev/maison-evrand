const PRODUCTS = new Set(["blazer-001", "trouser-001", "suit-001"]);
const COUNTRIES = new Set(["US", "GB", "CH", "NO", "IS", "AT", "BE", "BG", "HR", "CY", "CZ", "DK", "EE", "FI", "FR", "DE", "GR", "HU", "IE", "IT", "LV", "LT", "LU", "MT", "NL", "PL", "PT", "RO", "SK", "SI", "ES", "SE"]);
const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });
export async function onRequestGet({ request, env }) {
  const url = new URL(request.url);
  const country = (url.searchParams.get("country") || "").trim().toUpperCase();
  if (!COUNTRIES.has(country)) return json({ error: "Choose a supported delivery country." }, 400);
  let items;
  try { items = JSON.parse(url.searchParams.get("items") || ""); } catch { return json({ error: "Invalid basket." }, 400); }
  if (!Array.isArray(items) || items.length < 1 || items.length > 10) return json({ error: "Your basket is empty or invalid." }, 400);
  const quantities = new Map();
  for (const item of items) {
    const productId = typeof item?.productId === "string" ? item.productId : "";
    const quantity = Number(item?.quantity);
    if (!PRODUCTS.has(productId) || !Number.isInteger(quantity) || quantity < 1 || quantity > 10) return json({ error: "Invalid basket item." }, 400);
    quantities.set(productId, (quantities.get(productId) || 0) + quantity);
  }
  if (!env.DB) return json({ error: "Delivery pricing is temporarily unavailable." }, 503);
  try {
    const rows = await env.DB.prepare("SELECT product_id, shipping_minor FROM shipping_rates WHERE country_code = ? AND active = 1").bind(country).all();
    const rates = new Map((rows.results || []).map(row => [row.product_id, row.shipping_minor]));
    const missing = [];
    let shipping = 0;
    for (const [productId, quantity] of quantities) {
      if (!rates.has(productId)) missing.push(productId);
      else shipping += rates.get(productId) * quantity;
    }
    if (missing.length) return json({ ok: false, quote_available: false, country, missing_products: missing, message: "Delivery pricing for this selection is not confirmed yet. Please contact Maison Évrand for a shipping quote." });
    if (!Number.isSafeInteger(shipping) || shipping < 0 || shipping > 1000000) return json({ error: "The delivery quote is outside the permitted range." }, 422);
    return json({ ok: true, quote_available: true, country, shipping_minor: shipping, currency: "USD", rates_verified: true });
  } catch { return json({ error: "Delivery pricing is temporarily unavailable. Please contact customer support." }, 503); }
}
