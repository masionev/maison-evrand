const CATALOG = {
  "blazer-001": { name: "European Blazer", price: 11999, sizes: new Set(["XS","S","M","L","XL","2XL","3XL","4XL","5XL"]) },
  "trouser-001": { name: "Signature Tailored Trousers", price: 8499, sizes: new Set(["2XS","XS","S","M","L","XL","2XL","3XL","4XL"]) },
  "suit-001": { name: "Signature Tailored Suit", price: 17999, sizes: new Set(["S","M","L","XL","2XL","3XL","4XL"]) },
};
const COUNTRIES = new Set(["US","GB","CH","NO","IS","AT","BE","BG","HR","CY","CZ","DK","EE","FI","FR","DE","GR","HU","IE","IT","LV","LT","LU","MT","NL","PL","PT","RO","SK","SI","ES","SE"]);
const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });
export async function onRequestGet({ request, env }) {
  const origin = request.headers.get("Origin");
  if (origin && origin !== new URL(request.url).origin) return json({ error: "Request origin could not be verified." }, 403);
  const url = new URL(request.url);
  const country = (url.searchParams.get("country") || "").trim().toUpperCase();
  if (!COUNTRIES.has(country)) return json({ error: "Choose a supported delivery country." }, 400);
  let items;
  try { items = JSON.parse(url.searchParams.get("items") || ""); } catch { return json({ error: "Invalid basket." }, 400); }
  if (!Array.isArray(items) || items.length < 1 || items.length > 10) return json({ error: "Your basket is empty or invalid." }, 400);
  if (!env.DB) return json({ error: "Delivery pricing is temporarily unavailable." }, 503);
  const missing = [], lines = [];
  let subtotal = 0, shipping = 0;
  try {
    for (const item of items) {
      const product = CATALOG[item?.productId], size = typeof item?.size === "string" ? item.size : "";
      const quantity = Number(item?.quantity);
      if (!product || !product.sizes.has(size) || !Number.isInteger(quantity) || quantity < 1 || quantity > 10) return json({ error: "One or more basket items are invalid." }, 400);
      const rate = await env.DB.prepare(`SELECT first_item_minor, additional_item_minor FROM shipping_rate_matrix
        WHERE country_code = ? AND product_id = ? AND size = ? AND currency = 'USD' AND verified = 1 AND active = 1`)
        .bind(country, item.productId, size).first();
      if (!rate) { missing.push({ product_id: item.productId, size }); continue; }
      const lineShipping = rate.first_item_minor + rate.additional_item_minor * (quantity - 1);
      const lineSubtotal = product.price * quantity;
      subtotal += lineSubtotal; shipping += lineShipping;
      lines.push({ product_id: item.productId, size, quantity, subtotal_minor: lineSubtotal, shipping_minor: lineShipping });
    }
    if (missing.length) return json({ ok: false, quote_available: false, country, currency: "USD", missing, message: "A verified delivery rate is not available for every selected size and destination. No payment can be taken yet." });
    const total = subtotal + shipping;
    if (!Number.isSafeInteger(total) || total <= 0 || total > 3000000) return json({ error: "The order total is outside the permitted range." }, 422);
    return json({ ok: true, quote_available: true, country, currency: "USD", subtotal_minor: subtotal, shipping_minor: shipping, total_minor: total, lines });
  } catch { return json({ error: "Verified delivery pricing is unavailable. Please contact customer support." }, 503); }
}
