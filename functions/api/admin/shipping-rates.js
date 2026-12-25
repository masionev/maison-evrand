const PRODUCTS = new Set(["blazer-001", "trouser-001", "suit-001"]);
const COUNTRIES = new Set(["US", "GB", "CH", "NO", "IS", "AT", "BE", "BG", "HR", "CY", "CZ", "DK", "EE", "FI", "FR", "DE", "GR", "HU", "IE", "IT", "LV", "LT", "LU", "MT", "NL", "PL", "PT", "RO", "SK", "SI", "ES", "SE"]);
const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });
const clean = (v, max) => typeof v === "string" ? v.trim().slice(0, max) : "";
function equal(a, b) { if (!a || !b || a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; }
function authorized(request, env) { const expected = env.ADMIN_REVIEW_TOKEN || ""; const supplied = request.headers.get("x-admin-review-token") || ""; return expected.length >= 32 && supplied.length >= 32 && equal(expected, supplied); }

export async function onRequestGet({ request, env }) {
  if (!authorized(request, env)) return json({ error: "Unauthorized." }, 401);
  if (!env.DB) return json({ error: "Database is not configured." }, 503);
  try {
    const result = await env.DB.prepare("SELECT country_code, product_id, shipping_minor, active FROM shipping_rates ORDER BY country_code, product_id").all();
    return json({ rates: result.results || [] });
  } catch { return json({ error: "Shipping rates are unavailable. Apply the Preview D1 migration first." }, 503); }
}

export async function onRequestPost({ request, env }) {
  if (!authorized(request, env)) return json({ error: "Unauthorized." }, 401);
  if (!env.DB) return json({ error: "Database is not configured." }, 503);
  let body;
  try { body = await request.json(); } catch { return json({ error: "Invalid request." }, 400); }
  const country = clean(body?.country_code, 2).toUpperCase();
  const productId = clean(body?.product_id, 30);
  const shipping = Number(body?.shipping_minor);
  const active = body?.active === false ? 0 : 1;
  if (!COUNTRIES.has(country) || !PRODUCTS.has(productId) || !Number.isSafeInteger(shipping) || shipping < 0 || shipping > 1000000) return json({ error: "Enter a valid country, product and shipping amount in USD cents." }, 400);
  try {
    await env.DB.prepare(`INSERT INTO shipping_rates (country_code, product_id, shipping_minor, active, verified_at, updated_at)
      VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
      ON CONFLICT(country_code, product_id) DO UPDATE SET
        shipping_minor = excluded.shipping_minor, active = excluded.active,
        verified_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP`)
      .bind(country, productId, shipping, active).run();
    return json({ ok: true, country_code: country, product_id: productId, shipping_minor: shipping, active: Boolean(active) });
  } catch { return json({ error: "Could not save the shipping rate. Confirm the Preview D1 migration has been applied." }, 503); }
}
