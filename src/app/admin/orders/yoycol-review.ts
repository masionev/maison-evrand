// Shared types and safe client-side helpers for the Yoycol order review screen.
// Mirrors functions/_shared/yoycol-order.js without inventing SKU codes,
// design codes, placements, or shipping level codes.

export type OrderRecord = {
  order_id: string;
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  address_line1: string;
  address_line2: string | null;
  city: string;
  state_region: string | null;
  postal_code: string;
  country_code: string;
  amount_minor: number;
  currency: string;
  items_json: string;
  payment_status: string;
  fulfilment_status: string;
  tracking_number: string | null;
  tracking_url: string | null;
  razorpay_payment_id?: string | null;
  confirmation_email_status: string;
  shipping_email_status: string;
  created_at: string;
};

export type OrderItem = {
  productId?: string;
  name: string;
  size: string;
  colour: string;
  quantity: number;
};

export type YoycolItemSource = "productTemplate" | "catalog";

export type YoycolItemMapping = {
  lineKey: string;
  source: YoycolItemSource;
  skuCode: string;
  designCode: string;
  preboundVariantConfirmed: boolean;
  placementsJson: string;
  variantLabel: string;
  yoycolProductId: string;
};

export type YoycolPreparedItem = {
  lineKey: string;
  productId: string;
  name: string;
  description: string;
  component: "full" | "jacket_only";
  excludedComponent: string | null;
  size: string;
  colour: string;
  quantity: number;
  source: YoycolItemSource;
  yoycolProductId: string | null;
  skuCode: string;
  designCode: string;
  preboundVariantConfirmed: boolean;
  variantLabel: string | null;
  placementsCount: number;
  lineBlockers: string[];
};

export type YoycolExcludedItem = {
  lineKey: string;
  productId: string;
  name: string;
  size: string;
  colour: string;
  quantity: number;
  supplier: "PeaPrint";
  description: string;
  reason: string;
};

export type YoycolUnmappedItem = {
  lineKey: string;
  productId: string | null;
  name: string;
  size: string;
  colour: string;
  quantity: number;
  reason: string;
};

export type ValidationIssue = {
  code: string;
  field: string;
  message: string;
};

export type YoycolOrderAddress = {
  firstName: string;
  lastName: string;
  phone: string;
  country: string;
  province: string;
  city: string;
  address1: string;
  address2?: string;
  zip: string;
  email?: string;
};

export type YoycolPayloadItem = {
  source: YoycolItemSource;
  skuCode: string;
  quantity: number;
  designCode?: string;
  placements?: unknown[];
};

export type YoycolOrderPayload = {
  storeOrderSn: string;
  remark: string;
  thirdCreatedAt?: string;
  shippingLevelCode?: string;
  autoSwitchShippingLevel: boolean;
  address: YoycolOrderAddress;
  items: YoycolPayloadItem[];
};

export type YoycolPrepareResponse = {
  ok: boolean;
  test_mode: boolean;
  is_dry_run_sample?: boolean;
  submitted?: boolean;
  simulated?: boolean;
  message?: string;
  error?: string;
  yoycol_configured?: boolean;
  live_submission_enabled?: boolean;
  ready_to_submit: boolean;
  endpoint?: string;
  order_summary?: {
    order_id: string;
    payment_status: string;
    fulfilment_status: string;
    amount_minor: number;
    currency: string;
    created_at: string | null;
    payment_eligible: boolean;
  };
  yoycol_items?: YoycolPreparedItem[];
  excluded_items?: YoycolExcludedItem[];
  unmapped_items?: YoycolUnmappedItem[];
  address?: YoycolOrderAddress;
  yoycol_payload?: YoycolOrderPayload;
  blockers?: ValidationIssue[];
  warnings?: string[];
  yoycol_verification?: {
    attempted: boolean;
    reason?: string;
    checked_at?: string;
    variants?: {
      ok: boolean;
      http_status?: number;
      yoycol_code?: string | null;
      yoycol_message?: string | null;
      error?: string;
      data?: unknown;
    } | null;
    shipping_levels?: {
      ok: boolean;
      http_status?: number;
      yoycol_code?: string | null;
      yoycol_message?: string | null;
      error?: string;
      data?: unknown;
    } | null;
  } | null;
  yoycol_code?: string | null;
  yoycol_message?: string | null;
  yoycol_data?: unknown;
  note?: string;
  uncertain_outcome?: boolean;
};

export const DRY_RUN_ORDER_ID = "ME-DRY-RUN-001";

export function makeLineKey(item: Pick<OrderItem, "productId" | "size" | "colour">): string {
  return `${item.productId || "unknown"}|${item.size}|${item.colour}`;
}

export function parseOrderItemsSafe(raw: string): OrderItem[] {
  try {
    const value: unknown = JSON.parse(raw);
    if (!Array.isArray(value)) return [];
    return value.filter(
      (item): item is OrderItem =>
        Boolean(
          item &&
            typeof item === "object" &&
            typeof item.name === "string" &&
            typeof item.size === "string" &&
            typeof item.colour === "string" &&
            Number.isInteger(item.quantity) &&
            item.quantity > 0,
        ),
    );
  } catch {
    return [];
  }
}

export function orderHasYoycolItems(order: OrderRecord): boolean {
  return parseOrderItemsSafe(order.items_json).some(
    (item) => item.productId === "blazer-001" || item.productId === "suit-001",
  );
}

export function createDefaultMappings(order: OrderRecord): Record<string, YoycolItemMapping> {
  const mappings: Record<string, YoycolItemMapping> = {};
  for (const item of parseOrderItemsSafe(order.items_json)) {
    if (item.productId !== "blazer-001" && item.productId !== "suit-001") continue;
    const key = makeLineKey(item);
    // Prefill only exact supplier variants already verified in the read-only
    // Yoycol catalogue. These are White supplier-base variants; they do NOT
    // prove that Maison Évrand artwork/colour designs are bound to the template.
    const blazerSkuBySize: Record<string, string> = {
      XS: "ADS-3MOCXZ17-00000-FFFFFF-XS",
      S: "ADS-3MOCXZ17-00000-FFFFFF-S",
      M: "ADS-3MOCXZ17-00000-FFFFFF-M",
      L: "ADS-3MOCXZ17-00000-FFFFFF-L",
      XL: "ADS-3MOCXZ17-00000-FFFFFF-XL",
      "2XL": "ADS-3MOCXZ17-00000-FFFFFF-2XL",
      "3XL": "ADS-3MOCXZ17-00000-FFFFFF-3XL",
      "4XL": "ADS-3MOCXZ17-00000-FFFFFF-4XL",
      "5XL": "ADS-3MOCXZ17-00000-FFFFFF-5XL",
    };
    const verifiedSku =
      item.productId === "blazer-001"
        ? blazerSkuBySize[item.size] || ""
        : item.productId === "suit-001" && item.size === "M"
          ? "ADS-3MOCJX30-00000-FFFFFF-M"
          : "";
    mappings[key] = {
      lineKey: key,
      source: "productTemplate",
      skuCode: verifiedSku,
      designCode: "",
      preboundVariantConfirmed: false,
      placementsJson: "[]",
      variantLabel: verifiedSku ? `White supplier base / ${item.size} — design binding pending` : "",
      yoycolProductId: item.productId === "blazer-001" ? "5368" : "",
    };
  }
  return mappings;
}

export function defaultStoreOrderSn(orderId: string, testMode: boolean): string {
  const base = orderId.trim().slice(0, 56).replace(/[^A-Za-z0-9._-]/g, "-");
  if (testMode) {
    return base.startsWith("ME-TEST-") ? base.slice(0, 64) : `ME-TEST-${base}`.slice(0, 64);
  }
  return base.slice(0, 64);
}

export function splitCustomerNameClient(fullName: string): { firstName: string; lastName: string } {
  const cleaned = fullName.trim().slice(0, 160).replace(/\s+/g, " ");
  if (!cleaned) return { firstName: "", lastName: "" };
  const parts = cleaned.split(" ");
  if (parts.length === 1) return { firstName: parts[0], lastName: "" };
  return { firstName: parts[0], lastName: parts.slice(1).join(" ") };
}

export function parsePlacementsJson(raw: string): { placements: unknown[] | null; error: string | null } {
  const trimmed = raw.trim();
  if (!trimmed) return { placements: null, error: null };
  try {
    const parsed: unknown = JSON.parse(trimmed);
    if (!Array.isArray(parsed)) {
      return { placements: null, error: "placements must be a JSON array." };
    }
    return { placements: parsed, error: null };
  } catch {
    return { placements: null, error: "placements is not valid JSON." };
  }
}

export function buildLocalPreview(
  order: OrderRecord,
  mappings: Record<string, YoycolItemMapping>,
  options: {
    testMode: boolean;
    storeOrderSn: string;
    shippingLevelCode: string;
    autoSwitchShippingLevel: boolean;
    remark: string;
  },
): YoycolPrepareResponse {
  const blockers: ValidationIssue[] = [];
  const warnings: string[] = [];
  const isDryRunSample = options.testMode && order.order_id === DRY_RUN_ORDER_ID;
  const paymentEligible =
    isDryRunSample ||
    order.payment_status === "paid" ||
    order.payment_status === "partially_refunded";

  if (!paymentEligible) {
    blockers.push({
      code: "order_not_paid",
      field: "payment_status",
      message: `Order payment_status is "${order.payment_status}". Only paid or partially_refunded orders may be prepared for Yoycol.`,
    });
  }

  const items = parseOrderItemsSafe(order.items_json);
  const yoycolItems: YoycolPreparedItem[] = [];
  const excludedItems: YoycolExcludedItem[] = [];
  const unmappedItems: YoycolUnmappedItem[] = [];
  const payloadItems: YoycolPayloadItem[] = [];
  let hasSuitSplit = false;

  for (const item of items) {
    const lineKey = makeLineKey(item);
    const productId = item.productId || "";

    if (productId === "trouser-001") {
      excludedItems.push({
        lineKey,
        productId,
        name: item.name,
        size: item.size,
        colour: item.colour,
        quantity: item.quantity,
        supplier: "PeaPrint",
        description: "Signature Tailored Trousers",
        reason: "Full garment (fulfilled by PeaPrint)",
      });
      continue;
    }

    if (productId !== "blazer-001" && productId !== "suit-001") {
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

    const isSuit = productId === "suit-001";
    const description = isSuit
      ? "Signature Tailored Suit — jacket component"
      : "European Blazer";
    if (isSuit) {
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
        reason: "Trouser component (fulfilled by PeaPrint)",
      });
    }

    const mapping = mappings[lineKey] || {
      lineKey,
      source: "productTemplate" as const,
      skuCode: "",
      designCode: "",
      preboundVariantConfirmed: false,
      placementsJson: "[]",
      variantLabel: "",
      yoycolProductId: "",
    };
    const skuCode = mapping.skuCode.trim();
    const designCode = mapping.designCode.trim();
    const lineBlockers: string[] = [];

    if (!skuCode) {
      const msg = `Enter and verify the Yoycol skuCode for ${description} (${item.size} / ${item.colour}).`;
      lineBlockers.push(msg);
      blockers.push({ code: "missing_sku_code", field: lineKey, message: msg });
    } else if (!/^[A-Za-z0-9._-]{1,100}$/.test(skuCode)) {
      const msg = `skuCode "${skuCode}" contains unsupported characters.`;
      lineBlockers.push(msg);
      blockers.push({ code: "invalid_sku_code", field: lineKey, message: msg });
    }

    let placements: unknown[] | null = null;
    if (mapping.source === "productTemplate") {
      if (designCode && !/^[A-Za-z0-9._-]{1,100}$/.test(designCode)) {
        const msg = `designCode "${designCode}" contains unsupported characters.`;
        lineBlockers.push(msg);
        blockers.push({ code: "invalid_design_code", field: lineKey, message: msg });
      } else if (!designCode && !mapping.preboundVariantConfirmed) {
        const msg = `For ${description} (${item.size} / ${item.colour}), enter designCode or confirm the SKU is pre-bound in Yoycol.`;
        lineBlockers.push(msg);
        blockers.push({ code: "missing_design_or_binding", field: lineKey, message: msg });
      }
    } else {
      const parsed = parsePlacementsJson(mapping.placementsJson);
      if (parsed.error) {
        lineBlockers.push(parsed.error);
        blockers.push({ code: "invalid_placements", field: lineKey, message: parsed.error });
      } else if (!parsed.placements || parsed.placements.length === 0) {
        const msg = `Catalog-source item ${description} (${item.size} / ${item.colour}) requires artwork placements before submission.`;
        lineBlockers.push(msg);
        blockers.push({ code: "missing_placements", field: lineKey, message: msg });
      } else {
        placements = parsed.placements;
      }
    }

    const payloadItem: YoycolPayloadItem = {
      source: mapping.source,
      skuCode,
      quantity: item.quantity,
      ...(mapping.source === "productTemplate" && designCode ? { designCode } : {}),
      ...(mapping.source === "catalog" && placements && placements.length > 0 ? { placements } : {}),
    };
    payloadItems.push(payloadItem);

    yoycolItems.push({
      lineKey,
      productId,
      name: item.name,
      description,
      component: isSuit ? "jacket_only" : "full",
      excludedComponent: isSuit ? "Trouser component (fulfilled by PeaPrint)" : null,
      size: item.size,
      colour: item.colour,
      quantity: item.quantity,
      source: mapping.source,
      yoycolProductId: mapping.yoycolProductId.trim() || null,
      skuCode,
      designCode,
      preboundVariantConfirmed: mapping.preboundVariantConfirmed,
      variantLabel: mapping.variantLabel.trim() || null,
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
    warnings.push("This order contains PeaPrint-only items. No Yoycol order is required.");
  }

  const { firstName, lastName } = splitCustomerNameClient(order.customer_name);
  const country = (order.country_code || "").trim().toUpperCase();
  const province = (order.state_region || "").trim();
  const city = (order.city || "").trim();
  const address1 = (order.address_line1 || "").trim();
  const address2 = (order.address_line2 || "").trim();
  const zip = (order.postal_code || "").trim();
  const phone = (order.customer_phone || "").trim();
  const email = (order.customer_email || "").trim();

  const address: YoycolOrderAddress = {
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

  const placeholderOnly = /^[-–—_./\s]+$/;
  const requiredFields: Array<[string, string, string]> = [
    ["firstName", firstName, "Recipient first name"],
    ["country", /^[A-Z]{2}$/.test(country) ? country : "", "ISO 2-letter country code"],
    ["province", province, "State / province / region"],
    ["city", city, "City"],
    ["address1", address1, "Address line 1"],
    ["zip", zip, "Postal / ZIP code"],
  ];
  for (const [field, value, label] of requiredFields) {
    if (!value || placeholderOnly.test(value)) {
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

  const storeOrderSn = options.storeOrderSn.trim() || defaultStoreOrderSn(order.order_id, options.testMode);
  if (!/^[A-Za-z0-9._-]{3,64}$/.test(storeOrderSn)) {
    blockers.push({
      code: "invalid_store_order_sn",
      field: "storeOrderSn",
      message: "storeOrderSn must be 3–64 characters using letters, numbers, dots, underscores, or hyphens.",
    });
  }

  const shippingLevelCode = options.shippingLevelCode.trim();
  if (shippingLevelCode && !/^[A-Za-z0-9._-]{1,64}$/.test(shippingLevelCode)) {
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

  const defaultRemark = hasSuitSplit
    ? `Maison Évrand ${order.order_id} — jacket component only (trousers via PeaPrint)`
    : `Maison Évrand ${order.order_id}`;
  const remark = options.remark.trim() || defaultRemark;

  warnings.push(
    "Yoycol Open API v4 creates orders as Unpaid (orderStatus = 1, payStatus = 1). No automatic payment is charged and no customer email is sent.",
  );
  if (options.testMode) {
    warnings.push(
      "Safe test mode is active. This payload is for review and validation only and will not be submitted to Yoycol.",
    );
  }

  const normalizedCreated = (() => {
    const raw = (order.created_at || "").trim();
    if (!raw) return undefined;
    const iso = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(raw)
      ? `${raw.replace(" ", "T")}Z`
      : raw;
    const ms = Date.parse(iso);
    return Number.isFinite(ms) ? new Date(ms).toISOString() : undefined;
  })();

  const payload: YoycolOrderPayload = {
    storeOrderSn,
    remark,
    ...(normalizedCreated ? { thirdCreatedAt: normalizedCreated } : {}),
    ...(shippingLevelCode ? { shippingLevelCode } : {}),
    autoSwitchShippingLevel: options.autoSwitchShippingLevel,
    address,
    items: payloadItems,
  };

  return {
    ok: true,
    test_mode: options.testMode,
    is_dry_run_sample: isDryRunSample,
    endpoint: "POST /api/2025/open/v4/orders",
    order_summary: {
      order_id: order.order_id,
      payment_status: order.payment_status,
      fulfilment_status: order.fulfilment_status,
      amount_minor: order.amount_minor,
      currency: order.currency,
      created_at: order.created_at,
      payment_eligible: paymentEligible,
    },
    yoycol_items: yoycolItems,
    excluded_items: excludedItems,
    unmapped_items: unmappedItems,
    address,
    yoycol_payload: payload,
    blockers,
    warnings,
    ready_to_submit:
      !options.testMode &&
      paymentEligible &&
      yoycolItems.length > 0 &&
      blockers.length === 0,
  };
}
