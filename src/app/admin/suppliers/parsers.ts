export type OnlineStatusTone = "online" | "offline" | "unknown";

export type ParsedVariant = {
  id: string;
  skuCode: string | null;
  size: string | null;
  salesPriceRaw: string | number | null;
  salesPriceCurrency: string | null;
  realPriceRaw: string | number | null;
  onlineStatusLabel: string;
  onlineStatusTone: OnlineStatusTone;
  onlineStatusField: string | null;
  variantLabel: string | null;
};

export type ParsedShippingQuoteRow = {
  id: string;
  regionLabel: string | null;
  shippingLevelLabel: string | null;
  firstItemFeeRaw: string | number | null;
  additionalItemFeeRaw: string | number | null;
  currency: string | null;
  rawSummary: string | null;
};

export type ParsedShippingQuotes = {
  rows: ParsedShippingQuoteRow[];
  hasConfirmedCurrency: boolean;
  anyMissingCurrency: boolean;
  topLevelCurrency: string | null;
};

export type ParsedShippingLevel = {
  id: string;
  code: string | null;
  name: string | null;
  description: string | null;
};

type JsonRecord = Record<string, unknown>;

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readString(record: JsonRecord, keys: string[]): string | null {
  for (const key of keys) {
    const val = record[key];
    if (typeof val === "string") {
      const trimmed = val.trim();
      if (trimmed) return trimmed;
    }
    if (typeof val === "number" && Number.isFinite(val)) {
      return String(val);
    }
  }
  return null;
}

function readScalar(record: JsonRecord, keys: string[]): string | number | null {
  for (const key of keys) {
    const val = record[key];
    if (typeof val === "number" && Number.isFinite(val)) return val;
    if (typeof val === "string") {
      const trimmed = val.trim();
      if (trimmed) return trimmed;
    }
  }
  return null;
}

function extractArray(value: unknown, keys: string[]): unknown[] | null {
  if (Array.isArray(value)) return value;
  if (!isRecord(value)) return null;
  for (const key of keys) {
    if (Array.isArray(value[key])) return value[key] as unknown[];
  }
  return null;
}

function extractSize(variant: JsonRecord): string | null {
  const direct = readString(variant, ["size", "sizeName", "size_name", "specSize", "spec_size"]);
  if (direct) return direct;

  // Check structured attribute/option/spec arrays returned by catalog endpoints.
  const listKeys = ["specs", "options", "attributes", "properties", "variantOptions", "skuAttributes", "skuSpecs"];
  for (const listKey of listKeys) {
    const list = variant[listKey];
    if (Array.isArray(list)) {
      for (const entry of list) {
        if (!isRecord(entry)) continue;
        const name = readString(entry, ["name", "key", "label", "attrName", "attributeName", "optionName", "specName"]);
        if (name && /size/i.test(name)) {
          const val = readString(entry, ["value", "val", "attrValue", "attributeValue", "optionValue", "specValue", "label"]);
          if (val && val !== name) return val;
        }
      }
    } else if (isRecord(list)) {
      for (const [k, v] of Object.entries(list)) {
        if (/size/i.test(k) && (typeof v === "string" || typeof v === "number")) {
          const trimmed = String(v).trim();
          if (trimmed) return trimmed;
        }
      }
    }
  }

  return null;
}

function extractOnlineStatus(variant: JsonRecord): {
  label: string;
  tone: OnlineStatusTone;
  field: string | null;
} {
  const boolFields = ["isOnline", "is_online", "online", "onSale", "on_sale", "available", "enabled"];
  for (const field of boolFields) {
    if (typeof variant[field] === "boolean") {
      return {
        label: variant[field] ? "Online" : "Offline",
        tone: variant[field] ? "online" : "offline",
        field,
      };
    }
  }

  const statusFields = ["onlineStatus", "online_status", "saleStatus", "sale_status", "status", "isOnline", "is_online", "online", "onSale", "on_sale"];
  for (const field of statusFields) {
    const value = variant[field];
    if (value === undefined || value === null || value === "") continue;

    if (typeof value === "boolean") {
      return {
        label: value ? "Online" : "Offline",
        tone: value ? "online" : "offline",
        field,
      };
    }

    if (typeof value === "string") {
      const normalized = value.trim().toLowerCase();
      if (["online", "true", "on_sale", "onsale", "active", "listed", "published"].includes(normalized)) {
        return { label: `Online (${value.trim()})`, tone: "online", field };
      }
      if (["offline", "false", "off_sale", "offsale", "inactive", "unlisted", "disabled", "delisted"].includes(normalized)) {
        return { label: `Offline (${value.trim()})`, tone: "offline", field };
      }
      return { label: value.trim(), tone: "unknown", field };
    }

    if (typeof value === "number" && Number.isFinite(value)) {
      // Do not guess numeric status code meanings until confirmed with Yoycol.
      return { label: `${value} (raw status)`, tone: "unknown", field };
    }
  }

  return { label: "Not returned", tone: "unknown", field: null };
}

export function parseVariantsPayload(data: unknown): ParsedVariant[] {
  const topCurrency = isRecord(data)
    ? readString(data, ["currency", "currencyCode", "currency_code"])
    : null;
  const list =
    extractArray(data, ["variants", "list", "records", "items", "skuList", "skus"]) || [];

  return list.flatMap((entry, index): ParsedVariant[] => {
    if (!isRecord(entry)) return [];
    const skuCode = readString(entry, ["skuCode", "sku_code", "sku", "supplierSku", "variantSku"]);
    const size = extractSize(entry);
    const salesPriceRaw = readScalar(entry, ["salesPrice", "sales_price"]);
    const realPriceRaw = readScalar(entry, ["realPrice", "real_price"]);
    const salesPriceCurrency =
      readString(entry, ["currency", "currencyCode", "currency_code"]) || topCurrency;
    const onlineStatus = extractOnlineStatus(entry);
    const variantLabel = readString(entry, ["color", "colour", "colorName", "variantName", "title", "name"]);

    return [
      {
        id: skuCode || `variant-${index}`,
        skuCode,
        size,
        salesPriceRaw,
        salesPriceCurrency,
        realPriceRaw,
        onlineStatusLabel: onlineStatus.label,
        onlineStatusTone: onlineStatus.tone,
        onlineStatusField: onlineStatus.field,
        variantLabel,
      },
    ];
  });
}

export function formatSalesPrice(raw: string | number | null, currency: string | null): string {
  if (raw === null || raw === undefined || raw === "") return "Not returned";
  const numeric = typeof raw === "number" ? raw : Number(raw);
  const isCleanNumber = Number.isFinite(numeric) && String(raw).trim() !== "";
  const formattedNumber = isCleanNumber
    ? formatDecimalFaithfully(raw, numeric)
    : String(raw);

  if (!currency) {
    return `${formattedNumber} (currency unconfirmed)`;
  }

  const code = currency.toUpperCase();
  if (code === "USD" && isCleanNumber) {
    return `$${formattedNumber} USD`;
  }
  return `${formattedNumber} ${code}`;
}

export function formatQuoteAmount(raw: string | number | null, currency: string | null): string {
  if (raw === null || raw === undefined || raw === "") return "Not returned";
  const numeric = typeof raw === "number" ? raw : Number(raw);
  const isCleanNumber = Number.isFinite(numeric) && String(raw).trim() !== "";
  const formattedNumber = isCleanNumber
    ? formatDecimalFaithfully(raw, numeric)
    : String(raw);

  if (!currency) {
    // Keep the raw number, but label it so it cannot be mistaken for a confirmed
    // USD amount or a customer-specific shipping price.
    return `${formattedNumber} (currency unconfirmed)`;
  }

  const code = currency.toUpperCase();
  if (code === "USD" && isCleanNumber) {
    return `$${formattedNumber} USD`;
  }
  return `${formattedNumber} ${code}`;
}

function formatDecimalFaithfully(raw: string | number, numeric: number): string {
  if (typeof raw === "string" && /^\d+\.\d{3,}$/.test(raw.trim())) {
    return raw.trim();
  }
  if (typeof raw === "number" && !Number.isInteger(raw)) {
    const decimals = String(raw).split(".")[1] || "";
    if (decimals.length > 2) return String(raw);
  }
  return numeric.toFixed(2);
}

const REGION_KEYS = ["regionName", "region_name", "regionCode", "region_code", "region", "zoneName", "zone_name", "zone"];
const LEVEL_KEYS = [
  "shippingLevelName",
  "shipping_level_name",
  "levelName",
  "level_name",
  "shippingLevelCode",
  "shipping_level_code",
  "levelCode",
  "level_code",
  "shippingLevel",
  "shipping_level",
  "methodName",
  "method_name",
  "level",
  "name",
  "code",
];
const FIRST_FEE_KEYS = [
  "firstItemFee",
  "first_item_fee",
  "firstPrice",
  "first_price",
  "firstItemPrice",
  "first_item_price",
  "firstFee",
  "first_fee",
  "firstCost",
  "first_cost",
  "first",
];
const ADDITIONAL_FEE_KEYS = [
  "additionalItemFee",
  "additional_item_fee",
  "additionalPrice",
  "additional_price",
  "additionalItemPrice",
  "additional_item_price",
  "addItemPrice",
  "add_item_price",
  "addFee",
  "add_fee",
  "extraFee",
  "extra_fee",
  "subsequentPrice",
  "subsequent_price",
  "nextPrice",
  "next_price",
  "additional",
];
const CURRENCY_KEYS = ["currency", "currencyCode", "currency_code"];

function combineCodeAndName(record: JsonRecord, codeKeys: string[], nameKeys: string[]): string | null {
  const name = readString(record, nameKeys);
  const code = readString(record, codeKeys);
  if (name && code && name !== code) return `${name} (${code})`;
  return name || code;
}

function collectQuoteRows(
  node: unknown,
  context: { regionLabel: string | null; shippingLevelLabel: string | null; currency: string | null },
  out: ParsedShippingQuoteRow[],
): void {
  if (Array.isArray(node)) {
    for (const item of node) {
      collectQuoteRows(item, context, out);
    }
    return;
  }

  if (!isRecord(node)) return;

  const currency = readString(node, CURRENCY_KEYS) || context.currency;
  const regionLabel =
    combineCodeAndName(node, ["regionCode", "region_code"], ["regionName", "region_name"]) ||
    readString(node, REGION_KEYS) ||
    context.regionLabel;

  const firstItemFeeRaw = readScalar(node, FIRST_FEE_KEYS);
  const additionalItemFeeRaw = readScalar(node, ADDITIONAL_FEE_KEYS);
  const nestedArrays = ["quotes", "shippingQuotes", "shipping_quotes", "levels", "shippingLevels", "shipping_levels", "regions", "items", "list", "records", "details"];
  const foundNested = nestedArrays.some((key) => Array.isArray(node[key]));

  if (firstItemFeeRaw !== null || additionalItemFeeRaw !== null) {
    const levelLabel =
      combineCodeAndName(
        node,
        ["shippingLevelCode", "shipping_level_code", "levelCode", "level_code", "code"],
        ["shippingLevelName", "shipping_level_name", "levelName", "level_name", "methodName", "method_name", "name"],
      ) ||
      readString(node, LEVEL_KEYS) ||
      context.shippingLevelLabel;

    out.push({
      id: `quote-${out.length}`,
      regionLabel,
      shippingLevelLabel: levelLabel,
      firstItemFeeRaw,
      additionalItemFeeRaw,
      currency,
      rawSummary: null,
    });
    return;
  }

  if (foundNested) {
    const levelLabel =
      combineCodeAndName(
        node,
        ["shippingLevelCode", "shipping_level_code", "levelCode", "level_code"],
        ["shippingLevelName", "shipping_level_name", "levelName", "level_name", "methodName", "method_name"],
      ) || context.shippingLevelLabel;

    for (const key of nestedArrays) {
      if (Array.isArray(node[key])) {
        collectQuoteRows(node[key], { regionLabel, shippingLevelLabel: levelLabel, currency }, out);
      }
    }
    return;
  }

  // Handle record keyed by region/level name where values are nested arrays or objects.
  const entries = Object.entries(node).filter(([key]) => !CURRENCY_KEYS.includes(key));
  const hasStructuredValues = entries.some(([, val]) => Array.isArray(val) || isRecord(val));
  if (hasStructuredValues) {
    for (const [key, val] of entries) {
      const nextContext = context.regionLabel
        ? { regionLabel: context.regionLabel, shippingLevelLabel: key, currency }
        : { regionLabel: key, shippingLevelLabel: context.shippingLevelLabel, currency };
      collectQuoteRows(val, nextContext, out);
    }
    return;
  }

  // Leaf quote object with non-standard field names; preserve raw summary honestly.
  const summaryParts = entries
    .filter(([, val]) => val !== null && val !== undefined && val !== "")
    .slice(0, 6)
    .map(([k, v]) => `${k}: ${String(v)}`);
  if (summaryParts.length > 0) {
    out.push({
      id: `quote-${out.length}`,
      regionLabel,
      shippingLevelLabel: readString(node, LEVEL_KEYS) || context.shippingLevelLabel,
      firstItemFeeRaw: null,
      additionalItemFeeRaw: null,
      currency,
      rawSummary: summaryParts.join(" · "),
    });
  }
}

export function parseShippingQuotesPayload(data: unknown): ParsedShippingQuotes {
  const topLevelCurrency = isRecord(data) ? readString(data, CURRENCY_KEYS) : null;
  const rows: ParsedShippingQuoteRow[] = [];
  collectQuoteRows(data, { regionLabel: null, shippingLevelLabel: null, currency: topLevelCurrency }, rows);

  const hasConfirmedCurrency = rows.some((row) => Boolean(row.currency));
  const anyMissingCurrency =
    rows.length > 0 ? rows.some((row) => !row.currency) : !topLevelCurrency;

  return {
    rows,
    hasConfirmedCurrency,
    anyMissingCurrency,
    topLevelCurrency,
  };
}

export function parseShippingLevelsPayload(data: unknown): ParsedShippingLevel[] {
  const list = extractArray(data, ["levels", "list", "records", "items"]) || [];
  return list.flatMap((entry, index): ParsedShippingLevel[] => {
    if (!isRecord(entry)) return [];
    const code = readString(entry, ["code", "levelCode", "level_code"]);
    const name = readString(entry, ["name", "levelName", "level_name"]);
    const description = readString(entry, ["description", "desc"]);
    return [{ id: code || `level-${index}`, code, name, description }];
  });
}

export function isValidVerificationTimestamp(value: unknown): value is string {
  if (typeof value !== "string" || !value.trim()) return false;
  return Number.isFinite(Date.parse(value));
}

export function formatTimestamp(iso: string): string {
  const date = new Date(iso);
  if (!Number.isFinite(date.getTime())) return iso;
  return date.toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}
