function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

function secureEqual(a, b) {
  if (!a || !b || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function onRequestGet({ request, env }) {
  const supplied = request.headers.get("x-admin-review-token") || "";
  if (!env.ADMIN_REVIEW_TOKEN || !secureEqual(supplied, env.ADMIN_REVIEW_TOKEN)) {
    return json({ ok: false, error: "Unauthorized diagnostic request." }, 401);
  }

  return json({
    ok: true,
    environment: "preview-diagnostic",
    admin_api_secret_present: typeof env.ADMIN_API_SECRET === "string" && env.ADMIN_API_SECRET.length > 0,
    admin_api_secret_length: typeof env.ADMIN_API_SECRET === "string" ? env.ADMIN_API_SECRET.length : 0,
    admin_api_secret_meets_minimum: typeof env.ADMIN_API_SECRET === "string" && env.ADMIN_API_SECRET.length >= 32,
    admin_review_token_configured: Boolean(env.ADMIN_REVIEW_TOKEN),
  });
}
