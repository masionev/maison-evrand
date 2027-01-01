// Admin-only Yoycol order preparation and explicitly-guarded submission endpoint.
//
// POST /api/admin/yoycol/prepare
//   Authentication: Authorization: Bearer <ADMIN_API_SECRET>
//   Actions:
//     - action: "prepare"          Builds & validates a Yoycol v4 order payload from
//                                  an authoritative paid D1 order (or the safe
//                                  ME-DRY-RUN-001 test order when test_mode=true).
//                                  Optional verify_with_yoycol=true runs READ-ONLY
//                                  GET lookups only. Never submits or writes to D1.
//     - action: "lookup_reference" Runs one READ-ONLY Yoycol v4 GET lookup
//                                  (self-store-products, variants-by-sku, or
//                                  shipping-levels) so operators on /admin/orders
//                                  can verify SKUs & shipping levels using the
//                                  existing Yoycol credentials.
//     - action: "submit"           Explicitly-guarded live submission to
//                                  POST /api/2025/open/v4/orders.
//                                  Blocked unless ALL of the following hold:
//                                    1. test_mode is false (otherwise simulates only)
//                                    2. YOYCOL_ORDER_SUBMIT_ENABLED === "true"
//                                    3. confirm_live_submission === true
//                                    4. confirmation_text === "SUBMIT " + order_id
//                                    5. Order exists in D1 and is paid / partially_refunded
//                                    6. Zero validation blockers on server-rebuilt payload
//                                  Does NOT charge money, modify D1, or send emails.
//                                  (Yoycol API v4 orders always start Unpaid.)

import {
  yoycolConfigured,
  yoycolOrderSubmitEnabled,
  yoycolRequest,
} from "../../../_shared/yoycol.js";
import {
  DRY_RUN_ORDER,
  DRY_RUN_ORDER_ID,
  YOYCOL_CREATE_ORDER_PATH,
  prepareYoycolOrder,
} from "../../../_shared/yoycol-order.js";

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

async function sha256Bytes(value) {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(value),
  );
  return new Uint8Array(digest);
}

async function secureEqual(a, b) {
  if (!a || !b) return false;
  const [hashA, hashB] = await Promise.all([sha256Bytes(a), sha256Bytes(b)]);
  let diff = a.length ^ b.length;
  for (let i = 0; i < hashA.length; i++) diff |= hashA[i] ^ hashB[i];
  return diff === 0;
}

async function authorized(request, env) {
  const expected = env.ADMIN_API_SECRET || "";
  const supplied = (request.headers.get("Authorization") || "").replace(
    /^Bearer\s+/i,
    "",
  );
  if (!expected || !supplied) return false;
  return secureEqual(supplied, expected);
}

function clampInt(value, fallback, min, max) {
  const n = Number.parseInt(String(value ?? ""), 10);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

async function loadOrderFromDb(env, orderId) {
  if (!env.DB) {
    throw new Error("Order database is not configured in this environment.");
  }
  return env.DB.prepare(
    `SELECT order_id, razorpay_order_id, razorpay_payment_id, customer_name,
      customer_email, customer_phone, address_line1, address_line2, city, state_region,
      postal_code, country_code, amount_minor, currency, items_json, payment_status,
      fulfilment_status, refund_status, created_at, updated_at
      FROM orders WHERE order_id = ?`,
  )
    .bind(orderId)
    .first();
}

async function runReadOnlyVerification(env, prepared) {
  if (!yoycolConfigured(env)) {
    return {
      attempted: false,
      reason: "Yoycol credentials are not configured in this environment.",
      variants: null,
      shipping_levels: null,
    };
  }

  const skuCodes = Array.from(
    new Set(
      (prepared.yoycol_items || [])
        .map((item) => item.skuCode)
        .filter((code) => code && /^[A-Za-z0-9._-]{1,100}$/.test(code)),
    ),
  );

  const verification = {
    attempted: true,
    checked_at: new Date().toISOString(),
    variants: null,
    shipping_levels: null,
  };

  if (skuCodes.length > 0) {
    try {
      const { httpStatus, body } = await yoycolRequest(env, {
        method: "GET",
        path: "/api/2025/open/v4/catalog/variants",
        query: { sku_codes: skuCodes.join(",") },
      });
      const code = body?.code != null ? String(body.code) : null;
      verification.variants = {
        ok: httpStatus >= 200 && httpStatus < 300 && code === "100000",
        http_status: httpStatus,
        yoycol_code: code,
        yoycol_message: typeof body?.msg === "string" ? body.msg.slice(0, 300) : null,
        data: body?.data ?? null,
      };
    } catch {
      verification.variants = {
        ok: false,
        error: "Could not reach Yoycol variants endpoint (network error or timeout).",
      };
    }
  }

  try {
    const { httpStatus, body } = await yoycolRequest(env, {
      method: "GET",
      path: "/api/2025/open/v4/shipping/levels",
    });
    const code = body?.code != null ? String(body.code) : null;
    verification.shipping_levels = {
      ok: httpStatus >= 200 && httpStatus < 300 && code === "100000",
      http_status: httpStatus,
      yoycol_code: code,
      yoycol_message: typeof body?.msg === "string" ? body.msg.slice(0, 300) : null,
      data: body?.data ?? null,
    };
  } catch {
    verification.shipping_levels = {
      ok: false,
      error: "Could not reach Yoycol shipping levels endpoint (network error or timeout).",
    };
  }

  return verification;
}

async function handleLookupReference(env, body) {
  if (!yoycolConfigured(env)) {
    return json(
      {
        ok: false,
        error:
          "YOYCOL_ACCESS_KEY and/or YOYCOL_SECRET_KEY are not present in this Cloudflare Pages environment.",
      },
      503,
    );
  }

  const lookup = typeof body.lookup === "string" ? body.lookup : "";
  let path = "";
  let query = {};

  if (lookup === "shipping-levels") {
    path = "/api/2025/open/v4/shipping/levels";
  } else if (lookup === "self-store-products") {
    path = "/api/2025/open/v4/self_store/products";
    const keyword = typeof body.keyword === "string" ? body.keyword.trim() : "";
    if (keyword) {
      if (keyword.length > 80) return json({ ok: false, error: "keyword is too long." }, 400);
      query.keyword = keyword;
    }
    query.page = String(clampInt(body.page, 1, 1, 1000));
    query.size = String(clampInt(body.size, 20, 1, 50));
  } else if (lookup === "variants-by-sku") {
    const skuCodes = typeof body.sku_codes === "string" ? body.sku_codes.trim() : "";
    if (!skuCodes || skuCodes.length > 500 || !/^[A-Za-z0-9._,-]+$/.test(skuCodes)) {
      return json(
        { ok: false, error: "sku_codes must be a comma-separated list of valid SKU codes." },
        400,
      );
    }
    path = "/api/2025/open/v4/catalog/variants";
    query = { sku_codes: skuCodes };
  } else {
    return json(
      {
        ok: false,
        error: "lookup must be one of: self-store-products, variants-by-sku, shipping-levels.",
      },
      400,
    );
  }

  try {
    const { httpStatus, body: responseBody } = await yoycolRequest(env, {
      method: "GET",
      path,
      query,
    });
    const code = responseBody?.code != null ? String(responseBody.code) : null;
    const ok = httpStatus >= 200 && httpStatus < 300 && code === "100000";
    return json(
      {
        ok,
        provider: "yoycol",
        lookup,
        upstream_endpoint: `GET ${path}`,
        checked_at: new Date().toISOString(),
        http_status: httpStatus,
        yoycol_code: code,
        yoycol_message:
          typeof responseBody?.msg === "string" ? responseBody.msg.slice(0, 300) : null,
        data: responseBody?.data ?? null,
      },
      ok ? 200 : 502,
    );
  } catch {
    return json(
      {
        ok: false,
        provider: "yoycol",
        lookup,
        error: "The Yoycol API lookup could not be completed (network error or timeout).",
      },
      502,
    );
  }
}

export async function onRequestPost({ request, env }) {
  if (!(await authorized(request, env))) {
    return json({ error: "Unauthorized." }, 401);
  }

  const raw = await request.text();
  if (raw.length > 64000) {
    return json({ error: "Request payload is too large." }, 413);
  }

  let body;
  try {
    body = JSON.parse(raw);
  } catch {
    return json({ error: "Invalid JSON request body." }, 400);
  }

  const action = typeof body?.action === "string" ? body.action : "";

  if (action === "lookup_reference") {
    return handleLookupReference(env, body);
  }

  if (action !== "prepare" && action !== "submit") {
    return json(
      { error: "action must be one of: prepare, lookup_reference, submit." },
      400,
    );
  }

  const testMode = body.test_mode === true;
  const requestedOrderId =
    typeof body.order_id === "string" ? body.order_id.trim().slice(0, 100) : "";

  let order;
  if (testMode && (!requestedOrderId || requestedOrderId === DRY_RUN_ORDER_ID)) {
    order = DRY_RUN_ORDER;
  } else {
    if (!requestedOrderId) {
      return json({ error: "order_id is required." }, 400);
    }
    try {
      order = await loadOrderFromDb(env, requestedOrderId);
    } catch {
      return json(
        { error: "Order records are unavailable in this environment." },
        503,
      );
    }
    if (!order) {
      return json({ error: "Order not found." }, 404);
    }
  }

  const options = {
    store_order_sn: body.store_order_sn,
    shipping_level_code: body.shipping_level_code,
    auto_switch_shipping_level: body.auto_switch_shipping_level,
    remark: body.remark,
    item_mappings: body.item_mappings,
  };

  const prepared = prepareYoycolOrder({ order, options, testMode });
  const liveSubmissionEnabled = yoycolOrderSubmitEnabled(env);
  const configured = yoycolConfigured(env);

  // Enforce paid-only rule server-side: never return a Yoycol order payload
  // for unpaid or refunded D1 orders (only the synthetic ME-DRY-RUN-001 sample
  // is allowed in safe test mode).
  if (!prepared.order_summary?.payment_eligible) {
    return json(
      {
        ok: false,
        submitted: false,
        test_mode: testMode,
        order_summary: prepared.order_summary,
        blockers: prepared.blockers,
        warnings: prepared.warnings,
        ready_to_submit: false,
        yoycol_configured: configured,
        live_submission_enabled: liveSubmissionEnabled,
        error:
          "Only paid or partially refunded orders may be prepared for Yoycol.",
      },
      409,
    );
  }

  if (action === "prepare") {
    let verification = null;
    if (body.verify_with_yoycol === true) {
      verification = await runReadOnlyVerification(env, prepared);
    }

    return json(
      {
        ...prepared,
        yoycol_configured: configured,
        live_submission_enabled: liveSubmissionEnabled,
        yoycol_verification: verification,
        submitted: false,
      },
      200,
    );
  }

  // action === "submit" — strict explicit-confirmation gates.
  if (testMode) {
    return json(
      {
        ...prepared,
        simulated: true,
        submitted: false,
        yoycol_configured: configured,
        live_submission_enabled: liveSubmissionEnabled,
        message:
          "Safe test mode active. No order was sent to Yoycol, no money was charged, no database record was modified, and no customer email was sent.",
      },
      200,
    );
  }

  if (!configured) {
    return json(
      {
        ok: false,
        submitted: false,
        error:
          "YOYCOL_ACCESS_KEY and/or YOYCOL_SECRET_KEY are not configured in this Cloudflare Pages environment.",
      },
      503,
    );
  }

  if (!liveSubmissionEnabled) {
    return json(
      {
        ok: false,
        submitted: false,
        live_submission_enabled: false,
        error:
          'Live Yoycol order submission is disabled in this environment. Set YOYCOL_ORDER_SUBMIT_ENABLED="true" in Cloudflare Pages only when you are ready to allow explicitly-confirmed unpaid draft submissions.',
      },
      403,
    );
  }

  const expectedConfirmation = `SUBMIT ${order.order_id}`;
  if (
    body.confirm_live_submission !== true ||
    body.confirmation_text !== expectedConfirmation
  ) {
    return json(
      {
        ok: false,
        submitted: false,
        error: `Explicit admin confirmation is required. Confirm the checkbox and type "${expectedConfirmation}" exactly.`,
      },
      400,
    );
  }

  if (!prepared.ready_to_submit) {
    return json(
      {
        ...prepared,
        ok: false,
        submitted: false,
        error:
          "Order cannot be submitted to Yoycol until all blockers are resolved.",
      },
      409,
    );
  }

  try {
    const { httpStatus, body: responseBody } = await yoycolRequest(env, {
      method: "POST",
      path: YOYCOL_CREATE_ORDER_PATH,
      body: prepared.yoycol_payload,
    });
    const code = responseBody?.code != null ? String(responseBody.code) : null;
    const ok = httpStatus >= 200 && httpStatus < 300 && code === "100000";

    return json(
      {
        ok,
        submitted: ok,
        simulated: false,
        order_id: order.order_id,
        store_order_sn: prepared.yoycol_payload.storeOrderSn,
        upstream_endpoint: `POST ${YOYCOL_CREATE_ORDER_PATH}`,
        http_status: httpStatus,
        yoycol_code: code,
        yoycol_message:
          typeof responseBody?.msg === "string"
            ? responseBody.msg.slice(0, 300)
            : null,
        yoycol_data: responseBody?.data ?? null,
        note: ok
          ? "Unpaid order created in Yoycol. No payment was charged, no D1 record was modified, and no customer email was sent. Review orderStatus, payStatus, canPay, and needApprovalType in Yoycol before approving payment."
          : "Yoycol did not confirm order creation. Check the response code and verify in the Yoycol dashboard before retrying (cancelled or existing storeOrderSn values cannot be reused).",
      },
      ok ? 200 : 502,
    );
  } catch {
    return json(
      {
        ok: false,
        submitted: false,
        uncertain_outcome: true,
        order_id: order.order_id,
        store_order_sn: prepared.yoycol_payload.storeOrderSn,
        error:
          "Yoycol request failed due to network error or timeout. Do NOT blindly resubmit — check your Yoycol store orders first using storeOrderSn to avoid duplicates.",
      },
      502,
    );
  }
}
