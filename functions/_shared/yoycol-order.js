// Pure, side-effect-free Yoycol order-preparation helpers for Cloudflare Pages Functions.
//
// Follows Yoycol Open API v4 (https://www.yoycol.com/api/v4/redoc):
//   Endpoint: POST /api/2025/open/v4/orders
//   Fields verified from official docs:
//     - storeOrderSn (unique per API store; cancelled numbers cannot be reused)
//     - remark (optional string)
//     - thirdCreatedAt (optional ISO-8601 timestamp string)
//     - shippingLevelCode (optional string; never invented)
//     - autoSwitchShippingLevel (boolean; defaults to false to prevent silent changes)
//     - address (OrderAddressDTO): firstName, lastName, phone, country, province,
//       city, address1, address2, zip, email
//     - items (SelfStoreOrderItemCreateRequest[]):
//         source ("productTemplate" | "catalog"), skuCode, quantity,
//         designCode (for productTemplate), placements (for catalog)
//
// Never invents SKU codes, design codes, placements, or shipping level codes.
// Never submits orders, charges money, updates D1, or sends customer emails.

export const ELIGIBLE_PAYMENT_STATUSES = new Set(["paid", "partially_refunded"]);
export const DRY_RUN_ORDER_ID = "ME-DRY-RUN-001";
export const YOYCOL_CREATE_ORDER_PATH = "/api/2025/open/v4/orders";

export const PRODUCT_SUPPLIER_RULES = Object.freeze({
  "blazer-001": Object.freeze({
    supplier: "Yoycol",
    component: "full",
    description: "European Blazer",
    excludedComponent: null,
  }),
  "trouser-001": Object.freeze({
    supplier: "PeaPrint",
    component: "excluded",
    description: "Signature Tailored Trousers",
    excludedComponent: "Full garment (fulfilled by PeaPrint)",
  }),
  "suit-001": Object.freeze({
    supplier: "Yoycol",
    component: "jacket_only",
    description: "Signature Tailored Suit — jacket component",
    excludedComponent: "Trouser component (fulfilled by PeaPrint)",
  }),
});

export const DRY_RUN_ORDER = Object.freeze({
  order_id: DRY_RUN_ORDER_ID,
  customer_name: "Preview Test Customer",
  customer_email: "test@example.invalid",
  customer_phone: "+1 000 000 0000",
  address_line1: "100 TEST STREET",
  address_line2: null,
  city: "New York",
  state_region: "NY",
  postal_code: "10001",
  country_code: "US",
  amount_minor: 0,
  currency: "USD",
  items_json: JSON.stringify([
    { productId: "blazer-001", name: "European Blazer", size: "M", colour: "Black", quantity: 1 },
    { productId: "trouser-001", name: "Signature Tailored Trousers", size: "M", colour: "Black", quantity: 1 },
    { productId: "suit-001", name: "Signature Tailored Suit", size: "M", colour: "Midnight Navy", quantity: 1 },
  ]),
  payment_status: "paid",
  fulfilment_status: "pending",
  created_at: "2027-01-01T00:00:00Z",
});

const SKU_CODE_PATTERN = /^[A-Za-z0-9._-]{1,100}$/;
const STORE_ORDER_SN_PATTERN = /^[A-Za-z0-9._-]{3,64}$/;
const DESIGN_CODE_PATTERN = /^[A-Za-z0-9._-]{1,100}$/;
const SHIPPING_LEVEL_PATTERN = /^[A-Za-z0-9._-]{1,64}$/;
const PLACEHOLDER_ONLY_PATTERN = /^[-–—_./\s]+$/;

function cleanString(value, maxLength = 200) {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, maxLength);
}

function isMissingOrPlaceholder(value) {
  const trimmed = cleanString(value, 300);
  return !trimmed || PLACEHOLDER_ONLY_PATTERN.test(trimmed);
}

export function isEligibleForFulfilment(order) {
  return Boolean(order && ELIGIBLE_PAYMENT_STATUSES.has(order.payment_status));
}

export function makeLineKey(item) {
  return `${item.productId || "unknown"}|${item.size}|${item.colour}`;
}

export function parseOrderItems(rawItemsJson) {
  try {
    const parsed = typeof rawItemsJson === "string" ? JSON.parse(rawItemsJson) : rawItemsJson;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item) =>
        item &&
        typeof item === "object" &&
        typeof item.name === "string" &&
        typeof item.size === "string" &&
        typeof item.colour === "string" &&
        Number.isInteger(item.quantity) &&
        item.quantity > 0,
    );
  } catch {
    return [];
  }
}

export function splitCustomerName(fullName) {
  const cleaned = cleanString(fullName, 160).replace(/\s+/g, " ");
  if (!cleaned) return { firstName: "", lastName: "" };
  const parts = cleaned.split(" ");
  if (parts.length === 1) return { firstName: parts[0], lastName: "" };
  return {
    firstName: parts[0],
    lastName: parts.slice(1).join(" "),
  };
}

export function toIsoTimestamp(raw) {
  if (typeof raw !== "string" || !raw.trim()) return null;
  const trimmed = raw.trim();
  // SQLite CURRENT_TIMESTAMP produces "YYYY-MM-DD HH:MM:SS" in UTC.
  const normalized = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(trimmed)
    ? `${trimmed.replace(" ", "T")}Z`
    : trimmed;
  const ms = Date.parse(normalized);
  if (!Number.isFinite(ms)) return null;
  return new Date(ms).toISOString();
}

export function normalizeMappingInput(rawMappings) {
  const map = new Map();
  if (!rawMappings) return map;

  if (Array.isArray(rawMappings)) {
    for (const entry of rawMappings) {
      if (!entry || typeof entry !== "object") continue;
      const lineKey = cleanString(entry.lineKey, 160);
      if (!lineKey) continue;
      map.set(lineKey, entry);
    }
    return map;
  }

  if (typeof rawMappings === "object") {
    for (const [key, entry] of Object.entries(rawMappings)) {
      if (!entry || typeof entry !== "object") continue;
      map.set(cleanString(key, 160), entry);
    }
  }
  return map;
}

export function sanitizeDefaultStoreOrderSn(orderId, testMode) {
  const base = cleanString(orderId, 56).replace(/[^A-Za-z0-9._-]/g, "-");
  if (testMode) {
    return base.startsWith("ME-TEST-") ? base.slice(0, 64) : `ME-TEST-${base}`.slice(0, 64);
  }
  return base.slice(0, 64);
}

// Builds and validates a complete Yoycol order-preparation draft from an
// authoritative order record (D1 row or DRY_RUN_ORDER).
export function prepareYoycolOrder({
  order,
  options = {},
  testMode = false,
}) {
  const blockers = [];
  const warnings = [];

  if (!order || typeof order !== "object") {
    return {
      ok: false,
      test_mode: Boolean(testMode),
      ready_to_submit: false,
      blockers: [{ code: "missing_order", field: "order", message: "Order record is missing." }],
      warnings: [],
    };
  }

  const isDryRunSample = testMode && order.order_id === DRY_RUN_ORDER_ID;
  const paymentEligible = isDryRunSample || isEligibleForFulfilment(order);

  if (!paymentEligible) {
    blockers.push({
      code: "order_not_paid",
      field: "payment_status",
      message: `Order payment_status is "${order.payment_status}". Only paid or partially_refunded orders may be prepared for Yoycol.`,
    });
  }

  const rawItems = parseOrderItems(order.items_json);
  if (rawItems.length === 0) {
    blockers.push({
      code: "no_items",
      field: "items_json",
      message: "Order contains no valid line items.",
    });
  }

  const mappingMap = normalizeMappingInput(options.item_mappings);
  const yoycolItems = [];
  const excludedItems = [];
  const unmappedItems = [];
  const payloadItems = [];
  let hasSuitSplit = false;

  for (const item of rawItems) {
    const productId = cleanString(item.productId, 64);
    const rule = PRODUCT_SUPPLIER_RULES[productId];
    const lineKey = makeLineKey(item);

    if (!rule) {
      unmappedItems.push({
        lineKey,
        productId: productId || null,
        name: item.name,
        size: item.size,
        colour: item.colour,
        quantity: item.quantity,
        reason: "Unrecognised productId — no supplier mapping is configured.",
      });
      blockers.push({
        code: "unmapped_product",
        field: lineKey,
        message: `Product "${item.name}" (${productId || "missing ID"}) has no recognised supplier mapping.`,
      });
      continue;
    }

    if (rule.supplier === "PeaPrint") {
      excludedItems.push({
        lineKey,
        productId,
        name: item.name,
        size: item.size,
        colour: item.colour,
        quantity: item.quantity,
        supplier: "PeaPrint",
        description: rule.description,
        reason: rule.excludedComponent,
      });
      continue;
    }

    if (rule.component === "jacket_only") {
      hasSuitSplit = true;
      excludedItems.push({
        lineKey,
        productId,
        name: item.name,
        size: item.size,
        colour: item.colour,
        quantity: item.quantity,
        supplier: "PeaPrint",
        description: "Signature Tailored Suit — trouser component",
        reason: rule.excludedComponent,
      });
    }

    const mapping = mappingMap.get(lineKey) || {};
    const source = mapping.source === "catalog" ? "catalog" : "productTemplate";
    const skuCode = cleanString(mapping.skuCode, 100);
    const designCode = cleanString(mapping.designCode, 100);
    const preboundConfirmed = mapping.preboundVariantConfirmed === true;
    const placements = Array.isArray(mapping.placements) ? mapping.placements : null;
    const variantLabel = cleanString(mapping.variantLabel, 120) || null;
    const yoycolProductId = cleanString(mapping.yoycolProductId, 40) || null;

    const lineBlockers = [];
    if (!skuCode) {
      lineBlockers.push(`Yoycol skuCode is required for ${rule.description} (${item.size} / ${item.colour}).`);
      blockers.push({
        code: "missing_sku_code",
        field: lineKey,
        message: `Enter and verify the Yoycol skuCode for ${rule.description} (${item.size} / ${item.colour}).`,
      });
    } else if (!SKU_CODE_PATTERN.test(skuCode)) {
      lineBlockers.push(`Invalid skuCode format for ${rule.description}.`);
      blockers.push({
        code: "invalid_sku_code",
        field: lineKey,
        message: `skuCode "${skuCode}" contains unsupported characters.`,
      });
    }

    if (source === "productTemplate") {
      if (designCode && !DESIGN_CODE_PATTERN.test(designCode)) {
        lineBlockers.push("Invalid designCode format.");
        blockers.push({
          code: "invalid_design_code",
          field: lineKey,
          message: `designCode "${designCode}" contains unsupported characters.`,
        });
      } else if (!designCode && !preboundConfirmed) {
        lineBlockers.push(
          "Provide a Yoycol designCode or confirm this SKU is already pre-bound to a product template in your Yoycol store.",
        );
        blockers.push({
          code: "missing_design_or_binding",
          field: lineKey,
          message: `For ${rule.description} (${item.size} / ${item.colour}), enter designCode or confirm the SKU is pre-bound in Yoycol.`,
        });
      }
    } else if (source === "catalog") {
      if (!placements || placements.length === 0) {
        lineBlockers.push("Catalog items require a non-empty placements array.");
        blockers.push({
          code: "missing_placements",
          field: lineKey,
          message: `Catalog-source item ${rule.description} (${item.size} / ${item.colour}) requires artwork placements before submission.`,
        });
      }
    }

    const payloadItem = {
      source,
      skuCode,
      quantity: item.quantity,
    };
    if (source === "productTemplate" && designCode) {
      payloadItem.designCode = designCode;
    }
    if (source === "catalog" && placements && placements.length > 0) {
      payloadItem.placements = placements;
    }

    payloadItems.push(payloadItem);
    yoycolItems.push({
      lineKey,
      productId,
      name: item.name,
      description: rule.description,
      component: rule.component,
      excludedComponent: rule.excludedComponent,
      size: item.size,
      colour: item.colour,
      quantity: item.quantity,
      source,
      yoycolProductId,
      skuCode,
      designCode,
      preboundVariantConfirmed: preboundConfirmed,
      variantLabel,
      placementsCount: placements ? placements.length : 0,
      lineBlockers,
    });
  }

  if (hasSuitSplit) {
    warnings.push(
      "Suit split applied: only the jacket component is included in this Yoycol order. Fulfil the trouser component separately via PeaPrint.",
    );
  }

  if (yoycolItems.length === 0 && excludedItems.length > 0 && unmappedItems.length === 0) {
    warnings.push(
      "This order contains PeaPrint-only items. No Yoycol order is required.",
    );
  }

  // Shipping address mapping (OrderAddressDTO)
  const { firstName, lastName } = splitCustomerName(order.customer_name);
  const country = cleanString(order.country_code, 2).toUpperCase();
  const province = cleanString(order.state_region, 100);
  const city = cleanString(order.city, 100);
  const address1 = cleanString(order.address_line1, 150);
  const address2 = cleanString(order.address_line2, 150);
  const zip = cleanString(order.postal_code, 30);
  const phone = cleanString(order.customer_phone, 30);
  const email = cleanString(order.customer_email, 254);

  const address = {
    firstName,
    lastName,
    phone,
    country,
    province,
    city,
    address1,
    ...(address2 ? { address2 } : {}),
    zip,
    ...(email ? { email } : {}),
  };

  const requiredAddressChecks = [
    ["firstName", firstName, "Recipient first name"],
    ["country", /^[A-Z]{2}$/.test(country) ? country : "", "ISO 2-letter country code"],
    ["province", province, "State / province / region"],
    ["city", city, "City"],
    ["address1", address1, "Address line 1"],
    ["zip", zip, "Postal / ZIP code"],
  ];

  for (const [field, value, label] of requiredAddressChecks) {
    if (isMissingOrPlaceholder(value)) {
      blockers.push({
        code: `missing_address_${field}`,
        field: `address.${field}`,
        message: `${label} is missing or placeholder-only. Yoycol marks orders with incomplete addresses as approval-blocked (canPay = false).`,
      });
    }
  }

  if (!lastName) {
    warnings.push(
      "Customer name contains only one word; lastName is empty. Verify carrier requirements before submitting.",
    );
  }
  if (!phone) {
    warnings.push("Customer phone number is blank. Many international carriers require a contact phone.");
  }

  // Order metadata
  const defaultStoreOrderSn = sanitizeDefaultStoreOrderSn(order.order_id, testMode);
  const storeOrderSn = cleanString(options.store_order_sn, 64) || defaultStoreOrderSn;
  if (!STORE_ORDER_SN_PATTERN.test(storeOrderSn)) {
    blockers.push({
      code: "invalid_store_order_sn",
      field: "storeOrderSn",
      message: "storeOrderSn must be 3–64 characters using letters, numbers, dots, underscores, or hyphens.",
    });
  }

  const shippingLevelCode = cleanString(options.shipping_level_code, 64);
  if (shippingLevelCode && !SHIPPING_LEVEL_PATTERN.test(shippingLevelCode)) {
    blockers.push({
      code: "invalid_shipping_level_code",
      field: "shippingLevelCode",
      message: "shippingLevelCode contains unsupported characters.",
    });
  } else if (!shippingLevelCode) {
    warnings.push(
      "No shippingLevelCode selected. Yoycol will apply its store default unless you select a verified level from GET /api/2025/open/v4/shipping/levels.",
    );
  }

  const autoSwitchShippingLevel = Boolean(options.auto_switch_shipping_level);
  const defaultRemark = hasSuitSplit
    ? `Maison Évrand ${order.order_id} — jacket component only (trousers via PeaPrint)`
    : `Maison Évrand ${order.order_id}`;
  const remark = cleanString(options.remark, 250) || defaultRemark;
  const thirdCreatedAt = toIsoTimestamp(order.created_at);

  const yoycolPayload = {
    storeOrderSn,
    remark,
    ...(thirdCreatedAt ? { thirdCreatedAt } : {}),
    ...(shippingLevelCode ? { shippingLevelCode } : {}),
    autoSwitchShippingLevel,
    address,
    items: payloadItems,
  };

  warnings.push(
    "Yoycol Open API v4 creates orders as Unpaid (orderStatus = 1, payStatus = 1). No automatic payment is charged and no customer email is sent.",
  );

  if (testMode) {
    warnings.push(
      "Safe test mode is active. This payload is for review and validation only and will not be submitted to Yoycol.",
    );
  }

  const readyToSubmit =
    !testMode &&
    paymentEligible &&
    yoycolItems.length > 0 &&
    blockers.length === 0;

  return {
    ok: true,
    test_mode: Boolean(testMode),
    is_dry_run_sample: isDryRunSample,
    order_summary: {
      order_id: order.order_id,
      payment_status: order.payment_status,
      fulfilment_status: order.fulfilment_status || "pending",
      amount_minor: order.amount_minor ?? 0,
      currency: order.currency || "USD",
      created_at: order.created_at || null,
      payment_eligible: paymentEligible,
    },
    endpoint: `POST ${YOYCOL_CREATE_ORDER_PATH}`,
    yoycol_items: yoycolItems,
    excluded_items: excludedItems,
    unmapped_items: unmappedItems,
    address,
    yoycol_payload: yoycolPayload,
    blockers,
    warnings,
    ready_to_submit: readyToSubmit,
  };
}
