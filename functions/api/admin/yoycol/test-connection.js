// Admin-only Yoycol connection test.
//
// GET  /api/admin/yoycol/test-connection
//   Reports whether the Yoycol secrets are present in this Pages
//   environment (booleans only, never values). Does not call Yoycol.
//
// POST /api/admin/yoycol/test-connection
//   Performs one signed, read-only Yoycol API request
//   (GET /api/2025/open/v4/shipping/levels) from the server and
//   reports whether authentication succeeded.
//
// Both require the existing ADMIN_REVIEW_TOKEN in the
// x-admin-review-token header, matching the reviews/enquiries admin
// endpoints. Yoycol credentials stay server-side and are never
// included in any response.

import {
  testYoycolConnection,
  yoycolConfigured,
} from "../../../_shared/yoycol.js";

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

function secureEqual(a, b) {
  if (!a || !b || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function adminConfigured(env) {
  return Boolean(env.ADMIN_REVIEW_TOKEN) && env.ADMIN_REVIEW_TOKEN.length >= 32;
}

function authorized(request, env) {
  const expected = env.ADMIN_REVIEW_TOKEN || "";
  const supplied = request.headers.get("x-admin-review-token") || "";
  return (
    expected.length >= 32 &&
    supplied.length >= 32 &&
    secureEqual(supplied, expected)
  );
}

export async function onRequestGet({ request, env }) {
  if (!adminConfigured(env)) {
    return json({ ok: false, error: "Admin access is not configured." }, 503);
  }
  if (!authorized(request, env)) return json({ error: "Unauthorized." }, 401);

  return json({
    ok: true,
    provider: "yoycol",
    configured: yoycolConfigured(env),
    access_key_present: Boolean(env.YOYCOL_ACCESS_KEY),
    secret_key_present: Boolean(env.YOYCOL_SECRET_KEY),
  });
}

export async function onRequestPost({ request, env }) {
  if (!adminConfigured(env)) {
    return json({ ok: false, error: "Admin access is not configured." }, 503);
  }
  if (!authorized(request, env)) return json({ error: "Unauthorized." }, 401);

  if (!yoycolConfigured(env)) {
    return json(
      {
        ok: false,
        provider: "yoycol",
        configured: false,
        error:
          "YOYCOL_ACCESS_KEY and/or YOYCOL_SECRET_KEY are not present in this Pages environment.",
      },
      503,
    );
  }

  try {
    const result = await testYoycolConnection(env);
    return json(
      {
        provider: "yoycol",
        configured: true,
        checked_at: new Date().toISOString(),
        test_endpoint: "GET /api/2025/open/v4/shipping/levels",
        ...result,
      },
      result.ok ? 200 : 502,
    );
  } catch {
    return json(
      {
        ok: false,
        provider: "yoycol",
        configured: true,
        checked_at: new Date().toISOString(),
        test_endpoint: "GET /api/2025/open/v4/shipping/levels",
        error: "The Yoycol API request could not be completed (network error or timeout).",
      },
      502,
    );
  }
}
