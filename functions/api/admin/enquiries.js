const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
});
function equal(a, b) {
  if (!a || !b || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
function authorized(request, env) {
  const expected = env.ADMIN_REVIEW_TOKEN || "";
  const supplied = request.headers.get("x-admin-review-token") || "";
  return expected.length >= 32 && supplied.length >= 32 && equal(expected, supplied);
}
export async function onRequestGet({ request, env }) {
  if (!authorized(request, env)) return json({ error: "Unauthorized or enquiry administration is not configured." }, 503);
  const status = new URL(request.url).searchParams.get("status") || "new";
  if (!["new", "reviewing", "replied", "closed"].includes(status)) return json({ error: "Invalid status." }, 400);
  try {
    const result = await env.DB.prepare(`SELECT id, customer_name, customer_email, customer_phone, address_line1,
      address_line2, city, state_region, postal_code, country_code, items_json, item_subtotal_minor,
      currency, status, support_email_status, created_at, updated_at
      FROM customer_enquiries WHERE status = ? ORDER BY created_at DESC LIMIT 100`).bind(status).all();
    return json({ enquiries: result.results || [] });
  } catch { return json({ error: "Enquiry records are unavailable. Apply the latest Preview D1 migration." }, 503); }
}
export async function onRequestPatch({ request, env }) {
  if (!authorized(request, env)) return json({ error: "Unauthorized or enquiry administration is not configured." }, 503);
  let body;
  try { body = await request.json(); } catch { return json({ error: "Invalid request." }, 400); }
  if (typeof body?.id !== "string" || !["new", "reviewing", "replied", "closed"].includes(body?.status)) {
    return json({ error: "Choose a valid enquiry status." }, 400);
  }
  try {
    const result = await env.DB.prepare("UPDATE customer_enquiries SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?")
      .bind(body.status, body.id).run();
    if (result.meta?.changes !== 1) return json({ error: "Enquiry not found." }, 404);
    return json({ ok: true });
  } catch { return json({ error: "Enquiry status could not be updated." }, 503); }
}
