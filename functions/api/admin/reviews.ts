interface D1Statement {
  bind(...values: unknown[]): D1Statement;
  all<T = Record<string, unknown>>(): Promise<{ results: T[] }>;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  run(): Promise<unknown>;
}
interface D1Database { prepare(query: string): D1Statement; }
interface Env { DB: D1Database; ADMIN_REVIEW_TOKEN?: string; }
type PagesFunction<E> = (context: { request: Request; env: E }) => Promise<Response>;

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });

function safeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let mismatch = 0;
  for (let i = 0; i < a.length; i++) mismatch |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return mismatch === 0;
}

function authorized(request: Request, env: Env) {
  const expected = env.ADMIN_REVIEW_TOKEN || "";
  const supplied = request.headers.get("x-admin-review-token") || "";
  return expected.length >= 32 && supplied.length >= 32 && safeEqual(expected, supplied);
}

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  if (!env.ADMIN_REVIEW_TOKEN || env.ADMIN_REVIEW_TOKEN.length < 32) {
    return json({ error: "Review administration is not configured yet." }, 503);
  }
  if (!authorized(request, env)) return json({ error: "Access denied." }, 401);

  const status = new URL(request.url).searchParams.get("status") || "pending";
  if (!["pending", "approved", "rejected"].includes(status)) return json({ error: "Invalid status." }, 400);
  const { results } = await env.DB.prepare(
    "SELECT id, product_id, reviewer_name, reviewer_email, rating, review_title, comment, order_reference, publish_permission, verified_purchase, status, created_at FROM customer_reviews WHERE status = ? ORDER BY created_at DESC LIMIT 100"
  ).bind(status).all();
  return json({ reviews: results || [] });
};

export const onRequestPatch: PagesFunction<Env> = async ({ request, env }) => {
  if (!env.ADMIN_REVIEW_TOKEN || env.ADMIN_REVIEW_TOKEN.length < 32) {
    return json({ error: "Review administration is not configured yet." }, 503);
  }
  if (!authorized(request, env)) return json({ error: "Access denied." }, 401);

  let body: Record<string, unknown>;
  try { body = await request.json() as Record<string, unknown>; }
  catch { return json({ error: "Invalid request." }, 400); }

  const id = String(body.id || "");
  const status = String(body.status || "");
  const verifiedPurchase = body.verifiedPurchase === true;
  if (!id || !["approved", "rejected"].includes(status)) return json({ error: "Choose approve or reject." }, 400);

  const review = await env.DB.prepare(
    "SELECT id, publish_permission, order_reference FROM customer_reviews WHERE id = ?"
  ).bind(id).first<{ id: string; publish_permission: number; order_reference: string | null }>();
  if (!review) return json({ error: "Review not found." }, 404);
  if (status === "approved" && review.publish_permission !== 1) return json({ error: "The customer has not permitted publication." }, 409);
  if (verifiedPurchase && !review.order_reference) return json({ error: "An order reference is required before marking a purchase as verified." }, 409);

  await env.DB.prepare(
    "UPDATE customer_reviews SET status = ?, verified_purchase = ?, moderated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ?"
  ).bind(status, status === "approved" && verifiedPurchase ? 1 : 0, id).run();

  return json({ ok: true });
};
