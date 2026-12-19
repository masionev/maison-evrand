interface D1Statement {
  bind(...values: unknown[]): D1Statement;
  all<T = Record<string, unknown>>(): Promise<{ results: T[] }>;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  run(): Promise<unknown>;
}
interface D1Database {
  prepare(query: string): D1Statement;
  batch(statements: D1Statement[]): Promise<unknown[]>;
}
interface Env { DB: D1Database; }
type PagesFunction<E> = (context: { request: Request; env: E }) => Promise<Response>;

const allowedProducts = new Set(["blazer-001", "trouser-001", "suit-001"]);
const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });

async function hashIp(value: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const productId = new URL(request.url).searchParams.get("productId") || "";
  if (!allowedProducts.has(productId)) return json({ error: "A valid product is required." }, 400);

  const { results } = await env.DB.prepare(
    "SELECT id, product_id, reviewer_name, rating, review_title, comment, verified_purchase, created_at FROM customer_reviews WHERE product_id = ? AND status = 'approved' AND publish_permission = 1 ORDER BY created_at DESC LIMIT 50"
  ).bind(productId).all();

  return json({ reviews: results || [] });
};

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  if (!request.headers.get("content-type")?.includes("application/json")) {
    return json({ error: "Send the review as JSON." }, 415);
  }

  let body: Record<string, unknown>;
  try { body = await request.json() as Record<string, unknown>; }
  catch { return json({ error: "The review could not be read." }, 400); }

  const productId = String(body.productId || "");
  const reviewerName = String(body.reviewerName || "").trim();
  const reviewerEmail = String(body.reviewerEmail || "").trim().toLowerCase();
  const rating = Number(body.rating);
  const reviewTitle = String(body.reviewTitle || "").trim();
  const comment = String(body.comment || "").trim();
  const orderReference = String(body.orderReference || "").trim();
  const publishPermission = body.publishPermission === true;

  if (!allowedProducts.has(productId)) return json({ error: "Choose a valid product." }, 400);
  if (reviewerName.length < 2 || reviewerName.length > 80) return json({ error: "Enter a name between 2 and 80 characters." }, 400);
  if (reviewerEmail.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(reviewerEmail)) return json({ error: "Enter a valid email address." }, 400);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) return json({ error: "Choose a rating from 1 to 5." }, 400);
  if (reviewTitle.length > 100 || comment.length < 10 || comment.length > 2000 || orderReference.length > 80) {
    return json({ error: "Check the review title, comment and order reference lengths." }, 400);
  }

  const ip = request.headers.get("cf-connecting-ip");
  if (!ip) return json({ error: "We could not securely receive this submission. Please try again." }, 400);
  const ipHash = await hashIp(ip);
  const recent = await env.DB.prepare(
    "SELECT COUNT(*) AS total FROM customer_review_rate_limits WHERE ip_hash = ? AND created_at >= datetime('now', '-1 day')"
  ).bind(ipHash).first<{ total: number }>();
  if ((recent?.total || 0) >= 3) return json({ error: "Please wait before submitting another review." }, 429);

  const id = crypto.randomUUID();
  await env.DB.batch([
    env.DB.prepare("DELETE FROM customer_review_rate_limits WHERE created_at < datetime('now', '-2 days')"),
    env.DB.prepare("INSERT INTO customer_review_rate_limits (ip_hash) VALUES (?)").bind(ipHash),
    env.DB.prepare(
      "INSERT INTO customer_reviews (id, product_id, reviewer_name, reviewer_email, rating, review_title, comment, order_reference, publish_permission, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')"
    ).bind(id, productId, reviewerName, reviewerEmail, rating, reviewTitle || null, comment, orderReference || null, publishPermission ? 1 : 0),
  ]);

  return json({ ok: true, message: "Thank you. Your review has been received and will be checked before publication." }, 201);
};
