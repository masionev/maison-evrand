import assert from "node:assert/strict";
import test from "node:test";
import {
  DRY_RUN_ORDER,
  DRY_RUN_ORDER_ID,
  YOYCOL_CREATE_ORDER_PATH,
  prepareYoycolOrder,
  splitCustomerName,
  toIsoTimestamp,
} from "../functions/_shared/yoycol-order.js";
import { onRequestPost } from "../functions/api/admin/yoycol/prepare.js";
import { yoycolRequest } from "../functions/_shared/yoycol.js";

const ADMIN_SECRET = "test-admin-secret-value-at-least-32-chars-long";

function makePaidOrder(overrides = {}) {
  return {
    order_id: "ME-ORD-1001",
    customer_name: "Claire Beaumont",
    customer_email: "claire@example.com",
    customer_phone: "+33123456789",
    address_line1: "12 Rue de Rivoli",
    address_line2: "Apt 4",
    city: "Paris",
    state_region: "Ile-de-France",
    postal_code: "75001",
    country_code: "fr",
    amount_minor: 29998,
    currency: "USD",
    items_json: JSON.stringify([
      { productId: "blazer-001", name: "European Blazer", size: "M", colour: "Black", quantity: 1 },
      { productId: "trouser-001", name: "Signature Tailored Trousers", size: "M", colour: "Black", quantity: 1 },
      { productId: "suit-001", name: "Signature Tailored Suit", size: "L", colour: "Midnight Navy", quantity: 2 },
    ]),
    payment_status: "paid",
    fulfilment_status: "pending",
    created_at: "2027-01-01 05:00:00",
    ...overrides,
  };
}

function makeFakeDb(orderRow) {
  return {
    prepare() {
      return {
        bind(orderId) {
          return {
            async first() {
              if (!orderRow || orderRow.order_id !== orderId) return null;
              return orderRow;
            },
          };
        },
      };
    },
  };
}

function makeRequest(body, auth = `Bearer ${ADMIN_SECRET}`) {
  const headers = { "Content-Type": "application/json" };
  if (auth) headers.Authorization = auth;
  return new Request("https://preview.maison-evrand.example/api/admin/yoycol/prepare", {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  });
}

test("splitCustomerName handles multi-word, single-word, and empty names", () => {
  assert.deepEqual(splitCustomerName("Claire Beaumont"), { firstName: "Claire", lastName: "Beaumont" });
  assert.deepEqual(splitCustomerName("Jean Luc Picard"), { firstName: "Jean", lastName: "Luc Picard" });
  assert.deepEqual(splitCustomerName("Prince"), { firstName: "Prince", lastName: "" });
  assert.deepEqual(splitCustomerName("   "), { firstName: "", lastName: "" });
});

test("toIsoTimestamp normalizes SQLite UTC timestamps", () => {
  assert.equal(toIsoTimestamp("2027-01-01 05:00:00"), "2027-01-01T05:00:00.000Z");
  assert.equal(toIsoTimestamp("not-a-date"), null);
});

test("prepareYoycolOrder splits suits into jacket-only for Yoycol and excludes trousers for PeaPrint", () => {
  const order = makePaidOrder();
  const result = prepareYoycolOrder({
    order,
    testMode: false,
    options: {
      item_mappings: [
        {
          lineKey: "blazer-001|M|Black",
          source: "productTemplate",
          skuCode: "YOY-BLZ-M-BLK",
          designCode: "DSN-BLZ-001",
        },
        {
          lineKey: "suit-001|L|Midnight Navy",
          source: "productTemplate",
          skuCode: "YOY-JKT-L-NVY",
          preboundVariantConfirmed: true,
        },
      ],
    },
  });

  assert.equal(result.ok, true);
  assert.equal(result.ready_to_submit, true);
  assert.equal(result.blockers.length, 0);
  assert.equal(result.yoycol_items.length, 2);
  assert.equal(result.excluded_items.length, 2);
  assert.equal(result.yoycol_payload.items.length, 2);
  assert.deepEqual(result.yoycol_payload.items, [
    { source: "productTemplate", skuCode: "YOY-BLZ-M-BLK", quantity: 1, designCode: "DSN-BLZ-001" },
    { source: "productTemplate", skuCode: "YOY-JKT-L-NVY", quantity: 2 },
  ]);
  assert.equal(result.yoycol_payload.address.country, "FR");
  assert.equal(result.yoycol_payload.address.firstName, "Claire");
  assert.equal(result.yoycol_payload.address.lastName, "Beaumont");
  assert.equal(result.yoycol_payload.address.province, "Ile-de-France");
  assert.equal(result.yoycol_payload.autoSwitchShippingLevel, false);
  assert.ok(result.excluded_items.every((item) => item.supplier === "PeaPrint"));
  assert.ok(result.warnings.some((w) => w.includes("Suit split applied")));
});

test("prepareYoycolOrder blocks unpaid orders, missing SKU/design/binding, and placeholder addresses", () => {
  const unpaid = makePaidOrder({
    payment_status: "created",
    state_region: "-",
    items_json: JSON.stringify([
      { productId: "blazer-001", name: "European Blazer", size: "M", colour: "Black", quantity: 1 },
      { productId: "unknown-999", name: "Mystery Item", size: "M", colour: "Black", quantity: 1 },
    ]),
  });
  const result = prepareYoycolOrder({ order: unpaid, testMode: false });
  const codes = new Set(result.blockers.map((b) => b.code));

  assert.equal(result.ready_to_submit, false);
  assert.ok(codes.has("order_not_paid"));
  assert.ok(codes.has("missing_sku_code"));
  assert.ok(codes.has("missing_design_or_binding"));
  assert.ok(codes.has("unmapped_product"));
  assert.ok(codes.has("missing_address_province"));
});

test("prepareYoycolOrder marks PeaPrint-only orders as not needing Yoycol", () => {
  const order = makePaidOrder({
    items_json: JSON.stringify([
      { productId: "trouser-001", name: "Signature Tailored Trousers", size: "M", colour: "Black", quantity: 1 },
    ]),
  });
  const result = prepareYoycolOrder({ order, testMode: false });
  assert.equal(result.yoycol_items.length, 0);
  assert.equal(result.excluded_items.length, 1);
  assert.equal(result.ready_to_submit, false);
  assert.ok(result.warnings.some((w) => w.includes("No Yoycol order is required")));
});

test("endpoint rejects unauthorized calls and unpaid orders", async () => {
  const env = { ADMIN_API_SECRET: ADMIN_SECRET, DB: makeFakeDb(makePaidOrder({ payment_status: "created" })) };

  const unauthRes = await onRequestPost({
    request: makeRequest({ action: "prepare", order_id: "ME-ORD-1001" }, ""),
    env,
  });
  assert.equal(unauthRes.status, 401);

  const unpaidRes = await onRequestPost({
    request: makeRequest({ action: "prepare", order_id: "ME-ORD-1001" }),
    env,
  });
  assert.equal(unpaidRes.status, 409);
  const unpaidJson = await unpaidRes.json();
  assert.equal(unpaidJson.yoycol_payload, undefined);
});

test("safe test mode simulates without calling fetch or requiring live submission gate", async () => {
  const originalFetch = globalThis.fetch;
  let fetchCalls = 0;
  globalThis.fetch = async () => {
    fetchCalls++;
    throw new Error("fetch must not be called in safe test mode");
  };

  try {
    const env = {
      ADMIN_API_SECRET: ADMIN_SECRET,
      YOYCOL_ACCESS_KEY: "ak-test",
      YOYCOL_SECRET_KEY: "sk-test",
    };
    const res = await onRequestPost({
      request: makeRequest({
        action: "submit",
        test_mode: true,
        order_id: DRY_RUN_ORDER_ID,
      }),
      env,
    });
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.simulated, true);
    assert.equal(data.submitted, false);
    assert.equal(data.yoycol_payload.storeOrderSn, `ME-TEST-${DRY_RUN_ORDER.order_id}`);
    assert.equal(fetchCalls, 0);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("live submission enforces opt-in flag, explicit confirmation text, and body-less HMAC signing", async () => {
  const originalFetch = globalThis.fetch;
  const order = makePaidOrder();
  const baseEnv = {
    ADMIN_API_SECRET: ADMIN_SECRET,
    YOYCOL_ACCESS_KEY: "ak-live-mock",
    YOYCOL_SECRET_KEY: "sk-live-mock",
    DB: makeFakeDb(order),
  };
  const mappings = [
    { lineKey: "blazer-001|M|Black", source: "productTemplate", skuCode: "SKU-BLZ", designCode: "DSN-1" },
    { lineKey: "suit-001|L|Midnight Navy", source: "productTemplate", skuCode: "SKU-JKT", preboundVariantConfirmed: true },
  ];

  let fetchCalls = 0;
  let captured = null;
  globalThis.fetch = async (url, options) => {
    fetchCalls++;
    captured = { url, options };
    return new Response(JSON.stringify({ code: "100000", msg: "success", data: { id: "YC-123" } }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };

  try {
    // 1. Blocked when YOYCOL_ORDER_SUBMIT_ENABLED is absent
    const disabledRes = await onRequestPost({
      request: makeRequest({
        action: "submit",
        test_mode: false,
        order_id: order.order_id,
        confirm_live_submission: true,
        confirmation_text: `SUBMIT ${order.order_id}`,
        item_mappings: mappings,
      }),
      env: baseEnv,
    });
    assert.equal(disabledRes.status, 403);
    assert.equal(fetchCalls, 0);

    // 2. Blocked when confirmation text does not match exactly
    const enabledEnv = { ...baseEnv, YOYCOL_ORDER_SUBMIT_ENABLED: "true" };
    const badConfirmRes = await onRequestPost({
      request: makeRequest({
        action: "submit",
        test_mode: false,
        order_id: order.order_id,
        confirm_live_submission: true,
        confirmation_text: "SUBMIT WRONG",
        item_mappings: mappings,
      }),
      env: enabledEnv,
    });
    assert.equal(badConfirmRes.status, 400);
    assert.equal(fetchCalls, 0);

    // 3. Succeeds when ALL gates pass, sending POST without body in signatureData
    const okRes = await onRequestPost({
      request: makeRequest({
        action: "submit",
        test_mode: false,
        order_id: order.order_id,
        confirm_live_submission: true,
        confirmation_text: `SUBMIT ${order.order_id}`,
        item_mappings: mappings,
      }),
      env: enabledEnv,
    });
    assert.equal(okRes.status, 200);
    const okData = await okRes.json();
    assert.equal(okData.submitted, true);
    assert.equal(fetchCalls, 1);
    assert.equal(captured.url, `https://www.yoycol.com${YOYCOL_CREATE_ORDER_PATH}`);
    assert.equal(captured.options.method, "POST");
    assert.equal(captured.options.headers["Content-Type"], "application/json");
    const sentBody = JSON.parse(captured.options.body);
    assert.equal(sentBody.items.length, 2);

    // Verify HMAC signature matches Yoycol v4 body-less signatureData
    const expectedSigData = [
      "method=POST",
      `path=${YOYCOL_CREATE_ORDER_PATH}`,
      `timestamp=${captured.options.headers["X-API-Timestamp"]}`,
      `nonce=${captured.options.headers["X-API-Nonce"]}`,
      `accessKey=${enabledEnv.YOYCOL_ACCESS_KEY}`,
      "algorithm=HmacSHA256",
      "version=4.0",
    ].join("\n");
    const key = await crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode(enabledEnv.YOYCOL_SECRET_KEY),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"],
    );
    const sigBuf = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(expectedSigData));
    const expectedSig = btoa(String.fromCharCode(...new Uint8Array(sigBuf)));
    assert.equal(captured.options.headers["X-API-Signature"], expectedSig);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("yoycolRequest preserves GET behavior without Content-Type header", async () => {
  const originalFetch = globalThis.fetch;
  let captured = null;
  globalThis.fetch = async (url, options) => {
    captured = { url, options };
    return new Response(JSON.stringify({ code: "100000", data: [] }), { status: 200 });
  };
  try {
    await yoycolRequest(
      { YOYCOL_ACCESS_KEY: "ak", YOYCOL_SECRET_KEY: "sk" },
      { method: "GET", path: "/api/2025/open/v4/shipping/levels" },
    );
    assert.equal(captured.options.method, "GET");
    assert.equal(captured.options.body, undefined);
    assert.equal(captured.options.headers["Content-Type"], undefined);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
