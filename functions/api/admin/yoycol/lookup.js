// Admin-only, read-only Yoycol API lookups.
//
// GET /api/admin/yoycol/lookup?action=<action>&...
//   action=catalog-search     &query=<keyword>&owner_only=true|false
//                             &page=<n>&size=<n>
//   action=self-store-products&keyword=<keyword>&page=<n>&size=<n>
//   action=product-variants   &product_id=<id>
//   action=variants-by-sku    &sku_codes=<code,code,...>
//   action=shipping-levels
//   action=sku-quotes         &sku_code=<code>
//
// Every action performs exactly one documented, read-only Yoycol API
// v4 GET request (https://www.yoycol.com/api/v4/redoc) using the
// existing server-side signing in functions/_shared/yoycol.js, and
// returns Yoycol's data unchanged. Nothing here creates, updates or
// orders anything, and nothing is written to any database.
//
// Requires the existing ADMIN_REVIEW_TOKEN in the
// x-admin-review-token header, matching the reviews/enquiries admin
// endpoints. Yoycol credentials stay server-side and are never
// included in any response.
//
// Interpretation guardrails (per the official documentation):
// - Variant `salesPrice` is returned exactly as Yoycol labels it; the
//   docs do not define it as supplier cost, so callers must not treat
//   it as cost until that is verified with Yoycol.
// - SKU shipping quotes carry no currency field and no country-level
//   input in the documented schema; region codes/names are returned
//   exactly as Yoycol defines them, without assumed meanings.

import { yoycolConfigured, yoycolRequest } from "../../../_shared/yoycol.js";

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

function clampInt(value, fallback, min, max) {
  const n = Number.parseInt(value, 10);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

// Builds the documented upstream request for an action, or returns an
// error string when a required parameter is missing/invalid. Only
// allow-listed actions and parameters are ever forwarded.
function buildUpstreamRequest(params) {
  const action = params.get("action") || "";

  switch (action) {
    case "catalog-search": {
      const query = {};
      const keyword = (params.get("query") || "").trim();
      if (keyword) {
        if (keyword.length > 80) return { error: "query is too long." };
        query.query = keyword;
      }
      const ownerOnly = params.get("owner_only");
      if (ownerOnly != null && ownerOnly !== "") {
        if (ownerOnly !== "true" && ownerOnly !== "false") {
          return { error: "owner_only must be true or false." };
        }
        query.owner_only = ownerOnly;
      }
      query.page = String(clampInt(params.get("page"), 1, 1, 1000));
      query.size = String(clampInt(params.get("size"), 20, 1, 50));
      return {
        action,
        path: "/api/2025/open/v4/catalog/products",
        query,
        notes: [
          "Product list carries no price field; use product-variants for variant salesPrice and currency.",
        ],
      };
    }

    case "self-store-products": {
      const query = {};
      const keyword = (params.get("keyword") || "").trim();
      if (keyword) {
        if (keyword.length > 80) return { error: "keyword is too long." };
        query.keyword = keyword;
      }
      query.page = String(clampInt(params.get("page"), 1, 1, 1000));
      query.size = String(clampInt(params.get("size"), 20, 1, 50));
      return {
        action,
        path: "/api/2025/open/v4/self_store/products",
        query,
        notes: [
          "Store product mappings only; any retailPrice is the store retail price, not supplier cost.",
        ],
      };
    }

    case "product-variants": {
      const productId = (params.get("product_id") || "").trim();
      if (!/^\d{1,20}$/.test(productId)) {
        return { error: "product_id must be the numeric Yoycol product ID." };
      }
      return {
        action,
        path: `/api/2025/open/v4/catalog/products/${productId}/variants`,
        query: {},
        notes: [
          "salesPrice is returned exactly as Yoycol labels it; the documentation does not define it as supplier cost.",
        ],
      };
    }

    case "variants-by-sku": {
      const skuCodes = (params.get("sku_codes") || "").trim();
      if (!skuCodes || skuCodes.length > 500 || !/^[A-Za-z0-9._,-]+$/.test(skuCodes)) {
        return { error: "sku_codes must be a comma-separated list of SKU codes." };
      }
      return {
        action,
        path: "/api/2025/open/v4/catalog/variants",
        query: { sku_codes: skuCodes },
        notes: [
          "salesPrice is returned exactly as Yoycol labels it; the documentation does not define it as supplier cost.",
        ],
      };
    }

    case "shipping-levels": {
      return {
        action,
        path: "/api/2025/open/v4/shipping/levels",
        query: {},
        notes: [
          "Levels carry code, name and description only; the documentation defines no estimated-days field.",
        ],
      };
    }

    case "sku-quotes": {
      const skuCode = (params.get("sku_code") || "").trim();
      if (!skuCode || skuCode.length > 100 || !/^[A-Za-z0-9._-]+$/.test(skuCode)) {
        return { error: "sku_code must be a single Yoycol SKU code." };
      }
      return {
        action,
        path: "/api/2025/open/v4/shipping/sku_quotes",
        query: { sku_code: skuCode },
        notes: [
          "Quotes are grouped by Yoycol region and shipping level exactly as returned; region definitions are Yoycol's, not assumed.",
          "The documented quote schema has no currency field; do not assume a currency until Yoycol confirms it.",
          "No country, postcode, quantity or method input is documented; first-item and additional-item prices are as returned.",
        ],
      };
    }

    default:
      return {
        error:
          "action must be one of: catalog-search, self-store-products, product-variants, variants-by-sku, shipping-levels, sku-quotes.",
      };
  }
}

export async function onRequestGet({ request, env }) {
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

  const params = new URL(request.url).searchParams;
  const upstream = buildUpstreamRequest(params);
  if (upstream.error) {
    return json({ ok: false, provider: "yoycol", error: upstream.error }, 400);
  }

  const queryString = new URLSearchParams(upstream.query).toString();
  const upstreamEndpoint =
    `GET ${upstream.path}` + (queryString ? `?${queryString}` : "");

  try {
    const { httpStatus, body } = await yoycolRequest(env, {
      method: "GET",
      path: upstream.path,
      query: upstream.query,
    });
    const code = body?.code != null ? String(body.code) : null;
    const ok = httpStatus >= 200 && httpStatus < 300 && code === "100000";

    return json(
      {
        ok,
        provider: "yoycol",
        action: upstream.action,
        upstream_endpoint: upstreamEndpoint,
        checked_at: new Date().toISOString(),
        http_status: httpStatus,
        yoycol_code: code,
        yoycol_message:
          typeof body?.msg === "string" ? body.msg.slice(0, 300) : null,
        notes: upstream.notes,
        data: body?.data ?? null,
      },
      ok ? 200 : 502,
    );
  } catch {
    return json(
      {
        ok: false,
        provider: "yoycol",
        action: upstream.action,
        upstream_endpoint: upstreamEndpoint,
        checked_at: new Date().toISOString(),
        error:
          "The Yoycol API request could not be completed (network error or timeout).",
      },
      502,
    );
  }
}
