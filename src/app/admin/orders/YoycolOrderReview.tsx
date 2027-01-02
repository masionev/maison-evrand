"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  parseShippingLevelsPayload,
  type ParsedShippingLevel,
} from "../suppliers/parsers";
import {
  DRY_RUN_ORDER_ID,
  buildLocalPreview,
  createDefaultMappings,
  defaultStoreOrderSn,
  parsePlacementsJson,
  type OrderRecord,
  type YoycolItemMapping,
  type YoycolItemSource,
  type YoycolPrepareResponse,
} from "./yoycol-review";

type Props = {
  order: OrderRecord;
  secret: string;
  initialTestMode: boolean;
  onClose: () => void;
};

type SelfStoreProductRow = {
  id: string;
  title: string;
  skuCodes: string[];
};

function parseSelfStoreProducts(data: unknown): SelfStoreProductRow[] {
  const list = Array.isArray(data)
    ? data
    : data && typeof data === "object"
      ? ((data as Record<string, unknown>).list ??
          (data as Record<string, unknown>).records ??
          (data as Record<string, unknown>).items ??
          (data as Record<string, unknown>).products)
      : null;
  if (!Array.isArray(list)) return [];
  return list.flatMap((entry, index): SelfStoreProductRow[] => {
    if (!entry || typeof entry !== "object") return [];
    const rec = entry as Record<string, unknown>;
    const title = String(rec.title ?? rec.name ?? rec.productName ?? `Product ${index + 1}`);
    const id = String(rec.id ?? rec.productId ?? rec.selfStoreProductId ?? index);
    const variants = Array.isArray(rec.variants)
      ? rec.variants
      : Array.isArray(rec.skus)
        ? rec.skus
        : [];
    const skuCodes = variants
      .map((v) =>
        v && typeof v === "object"
          ? String(
              (v as Record<string, unknown>).skuCode ??
                (v as Record<string, unknown>).sku_code ??
                (v as Record<string, unknown>).sku ??
                "",
            ).trim()
          : "",
      )
      .filter(Boolean);
    return [{ id, title, skuCodes }];
  });
}

function money(minor: number, currency: string) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency }).format(minor / 100);
}

export default function YoycolOrderReview({
  order,
  secret,
  initialTestMode,
  onClose,
}: Props) {
  const isDryRunSample = order.order_id === DRY_RUN_ORDER_ID;
  const [testMode, setTestMode] = useState(isDryRunSample || initialTestMode);
  const [mappings, setMappings] = useState<Record<string, YoycolItemMapping>>(() =>
    createDefaultMappings(order),
  );
  const [storeOrderSn, setStoreOrderSn] = useState(() =>
    defaultStoreOrderSn(order.order_id, isDryRunSample || initialTestMode),
  );
  const [shippingLevelCode, setShippingLevelCode] = useState("");
  const [autoSwitchShippingLevel, setAutoSwitchShippingLevel] = useState(false);
  const [remark, setRemark] = useState("");

  const [shippingLevels, setShippingLevels] = useState<ParsedShippingLevel[]>([]);
  const [selfStoreRows, setSelfStoreRows] = useState<SelfStoreProductRow[]>([]);
  const [selfStoreKeyword, setSelfStoreKeyword] = useState("");

  const [serverResult, setServerResult] = useState<YoycolPrepareResponse | null>(null);
  const [submitResult, setSubmitResult] = useState<YoycolPrepareResponse | null>(null);
  const [confirmChecked, setConfirmChecked] = useState(false);
  const [confirmationText, setConfirmationText] = useState("");

  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const localPreview = useMemo(
    () =>
      buildLocalPreview(order, mappings, {
        testMode,
        storeOrderSn,
        shippingLevelCode,
        autoSwitchShippingLevel,
        remark,
      }),
    [order, mappings, testMode, storeOrderSn, shippingLevelCode, autoSwitchShippingLevel, remark],
  );

  // Use local live preview while editing; display server verification metadata when present.
  const yoycolItems = localPreview.yoycol_items || [];
  const excludedItems = localPreview.excluded_items || [];
  const unmappedItems = localPreview.unmapped_items || [];
  const blockers = localPreview.blockers || [];
  const warnings = localPreview.warnings || [];
  const payloadJson = JSON.stringify(localPreview.yoycol_payload, null, 2);
  const expectedConfirmation = `SUBMIT ${order.order_id}`;
  const liveSubmissionEnabled = serverResult?.live_submission_enabled === true;

  function buildMappingsPayload() {
    return Object.values(mappings).map((entry) => {
      const parsedPlacements =
        entry.source === "catalog"
          ? parsePlacementsJson(entry.placementsJson).placements || []
          : undefined;
      return {
        lineKey: entry.lineKey,
        source: entry.source,
        skuCode: entry.skuCode.trim(),
        designCode: entry.designCode.trim(),
        preboundVariantConfirmed: entry.preboundVariantConfirmed,
        variantLabel: entry.variantLabel.trim(),
        yoycolProductId: entry.yoycolProductId.trim(),
        ...(parsedPlacements ? { placements: parsedPlacements } : {}),
      };
    });
  }

  function updateMapping(lineKey: string, patch: Partial<YoycolItemMapping>) {
    setMappings((current) => ({
      ...current,
      [lineKey]: { ...current[lineKey], ...patch },
    }));
    setSubmitResult(null);
  }

  function toggleTestMode(next: boolean) {
    if (isDryRunSample && !next) return;
    setTestMode(next);
    setStoreOrderSn((current) => {
      const prevDefault = defaultStoreOrderSn(order.order_id, !next);
      return !current.trim() || current === prevDefault
        ? defaultStoreOrderSn(order.order_id, next)
        : current;
    });
    setConfirmChecked(false);
    setConfirmationText("");
    setSubmitResult(null);
  }

  async function copyPayload() {
    try {
      await navigator.clipboard.writeText(payloadJson);
      setNotice("Yoycol JSON payload copied for manual review. Nothing was submitted.");
      setError("");
    } catch {
      setError("Clipboard access was blocked. Select and copy the JSON payload manually.");
    }
  }

  async function loadShippingLevels() {
    if (!secret.trim()) {
      setError("Enter the private ADMIN_API_SECRET at the top of this page to query Yoycol.");
      return;
    }
    setBusy("levels");
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/admin/yoycol/prepare", {
        method: "POST",
        headers: {
          Authorization: "Bearer " + secret,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          action: "lookup_reference",
          lookup: "shipping-levels",
        }),
        cache: "no-store",
      });
      const data = await response.json();
      if (!response.ok || !data.ok) {
        throw new Error(data.error || data.yoycol_message || "Could not load Yoycol shipping levels.");
      }
      const parsed = parseShippingLevelsPayload(data.data);
      setShippingLevels(parsed);
      setNotice(`Loaded ${parsed.length} read-only shipping level(s) from Yoycol.`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load Yoycol shipping levels.");
    } finally {
      setBusy("");
    }
  }

  async function loadSelfStoreProducts() {
    if (!secret.trim()) {
      setError("Enter the private ADMIN_API_SECRET at the top of this page to query Yoycol.");
      return;
    }
    setBusy("store-products");
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/admin/yoycol/prepare", {
        method: "POST",
        headers: {
          Authorization: "Bearer " + secret,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          action: "lookup_reference",
          lookup: "self-store-products",
          keyword: selfStoreKeyword.trim(),
          page: 1,
          size: 20,
        }),
        cache: "no-store",
      });
      const data = await response.json();
      if (!response.ok || !data.ok) {
        throw new Error(
          data.error || data.yoycol_message || "Could not load Yoycol self-store products.",
        );
      }
      const rows = parseSelfStoreProducts(data.data);
      setSelfStoreRows(rows);
      setNotice(
        `Loaded ${rows.length} self-store product(s) from Yoycol (read-only). Copy the exact SKU code into the matching line above.`,
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load Yoycol self-store products.");
    } finally {
      setBusy("");
    }
  }

  async function verifyOnServer(verifyWithYoycol: boolean) {
    if (!secret.trim()) {
      setError("Enter the private ADMIN_API_SECRET at the top of this page to run server-side verification.");
      return;
    }
    setBusy(verifyWithYoycol ? "verify-yoycol" : "prepare-server");
    setError("");
    setNotice("");
    setSubmitResult(null);
    try {
      const response = await fetch("/api/admin/yoycol/prepare", {
        method: "POST",
        headers: {
          Authorization: "Bearer " + secret,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          action: "prepare",
          order_id: order.order_id,
          test_mode: testMode,
          store_order_sn: storeOrderSn.trim(),
          shipping_level_code: shippingLevelCode.trim(),
          auto_switch_shipping_level: autoSwitchShippingLevel,
          remark: remark.trim(),
          item_mappings: buildMappingsPayload(),
          verify_with_yoycol: verifyWithYoycol,
        }),
        cache: "no-store",
      });
      const data = (await response.json()) as YoycolPrepareResponse;
      if (!response.ok) {
        throw new Error(data.error || "Server-side preparation failed.");
      }
      setServerResult(data);
      if (verifyWithYoycol) {
        setNotice(
          "Server-side preparation and read-only Yoycol verification complete. No order was submitted, no payment was charged, and no email was sent.",
        );
      } else {
        setNotice(
          "Server-side preparation validated against authoritative order data. No order was submitted, no payment was charged, and no email was sent.",
        );
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not validate order on server.");
    } finally {
      setBusy("");
    }
  }

  async function runSubmission() {
    setError("");
    setNotice("");
    setSubmitResult(null);

    if (testMode) {
      if (!secret.trim()) {
        setSubmitResult({
          ...localPreview,
          ok: true,
          simulated: true,
          submitted: false,
          message:
            "Local safe test mode simulation complete. No request was sent to Yoycol, no money was charged, no D1 record was modified, and no customer email was sent.",
        });
        setNotice("Safe test mode simulation passed locally.");
        return;
      }
      setBusy("submit-test");
      try {
        const response = await fetch("/api/admin/yoycol/prepare", {
          method: "POST",
          headers: {
            Authorization: "Bearer " + secret,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            action: "submit",
            order_id: order.order_id,
            test_mode: true,
            store_order_sn: storeOrderSn.trim(),
            shipping_level_code: shippingLevelCode.trim(),
            auto_switch_shipping_level: autoSwitchShippingLevel,
            remark: remark.trim(),
            item_mappings: buildMappingsPayload(),
          }),
          cache: "no-store",
        });
        const data = (await response.json()) as YoycolPrepareResponse;
        if (!response.ok) {
          throw new Error(data.error || "Test submission simulation failed.");
        }
        setSubmitResult(data);
        setNotice("Server-side safe test mode simulation passed. Nothing was sent to Yoycol.");
      } catch (e) {
        setError(e instanceof Error ? e.message : "Test submission simulation failed.");
      } finally {
        setBusy("");
      }
      return;
    }

    // Real submission path — explicit confirmation required.
    if (!secret.trim()) {
      setError("Enter the private ADMIN_API_SECRET first.");
      return;
    }
    if (!confirmChecked || confirmationText !== expectedConfirmation) {
      setError(`Confirm the review checkbox and type "${expectedConfirmation}" exactly.`);
      return;
    }
    setBusy("submit-live");
    try {
      const response = await fetch("/api/admin/yoycol/prepare", {
        method: "POST",
        headers: {
          Authorization: "Bearer " + secret,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          action: "submit",
          order_id: order.order_id,
          test_mode: false,
          confirm_live_submission: true,
          confirmation_text: confirmationText,
          store_order_sn: storeOrderSn.trim(),
          shipping_level_code: shippingLevelCode.trim(),
          auto_switch_shipping_level: autoSwitchShippingLevel,
          remark: remark.trim(),
          item_mappings: buildMappingsPayload(),
        }),
        cache: "no-store",
      });
      const data = (await response.json()) as YoycolPrepareResponse;
      setSubmitResult(data);
      if (!response.ok || !data.ok) {
        throw new Error(data.error || data.yoycol_message || "Yoycol did not accept the order.");
      }
      setNotice(
        data.note ||
          "Unpaid order created in Yoycol. No payment was charged and no customer email was sent.",
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not submit order to Yoycol.");
    } finally {
      setBusy("");
    }
  }

  return (
    <section
      id="yoycol-order-review"
      className="mt-10 border-2 border-[#22221F] bg-[#F8F5EE] p-5 md:p-8"
    >
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#C4AD89] pb-5">
        <div>
          <p className="text-[9px] tracking-[0.22em] text-[#9B805B]">
            YOYCOL OPEN API V4 / PRE-SUBMISSION REVIEW
          </p>
          <h2 className="mt-2 font-serif text-3xl">
            Supplier order review: {order.order_id}
          </h2>
          <p className="mt-2 max-w-2xl text-xs leading-6 text-[#22221F]/70">
            Review every product, variant SKU, jacket-only suit split, quantity, shipping level,
            and customer delivery address before anything is sent to{" "}
            <code className="font-mono">POST /api/2025/open/v4/orders</code>. No order is
            submitted automatically, no payment is charged, and no customer email is sent.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`px-3 py-1.5 text-[9px] font-semibold tracking-[0.15em] ${
              testMode
                ? "border border-[#9B805B] bg-[#EFE6D4] text-[#22221F]"
                : "bg-[#22221F] text-[#F3EFE7]"
            }`}
          >
            {testMode ? "SAFE TEST MODE" : "LIVE PREPARATION"}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="border border-[#22221F] px-4 py-2 text-[9px] tracking-[0.14em]"
          >
            CLOSE REVIEW
          </button>
        </div>
      </div>

      {/* Order status & Safe test mode switch */}
      <div className="mt-5 grid gap-4 md:grid-cols-2">
        <div className="border border-[#C4AD89]/80 bg-white/50 p-4">
          <p className="text-[9px] tracking-[0.16em] text-[#9B805B]">ORDER ELIGIBILITY</p>
          <p className="mt-2 text-sm font-medium">
            {order.order_id} · {money(order.amount_minor, order.currency)}
          </p>
          <p className="mt-1 text-xs uppercase tracking-wider text-[#22221F]/70">
            Payment: {order.payment_status} · Fulfilment: {order.fulfilment_status}
          </p>
          <p className="mt-2 text-[11px] text-[#22221F]/70">
            Need raw catalogue SKUs or shipping quotes first?{" "}
            <Link href="/admin/suppliers" className="underline underline-offset-4">
              Open Supplier Centre
            </Link>
            .
          </p>
        </div>
        <div className="border border-[#C4AD89]/80 bg-white/50 p-4">
          <p className="text-[9px] tracking-[0.16em] text-[#9B805B]">EXECUTION MODE</p>
          <label className="mt-2 flex cursor-pointer items-center gap-2 text-xs font-medium">
            <input
              type="checkbox"
              checked={testMode}
              disabled={isDryRunSample}
              onChange={(e) => toggleTestMode(e.target.checked)}
              className="h-4 w-4 accent-[#22221F]"
            />
            Safe test mode (dry run — never contacts Yoycol order creation)
          </label>
          <p className="mt-1.5 text-[11px] leading-5 text-[#22221F]/70">
            {isDryRunSample
              ? "Built-in dry-run sample ME-DRY-RUN-001 is locked to safe test mode."
              : "Disable safe test mode only after verifying every field and obtaining approval to create an unpaid draft order in Yoycol."}
          </p>
        </div>
      </div>

      {/* Customer shipping address */}
      <div className="mt-6 border border-[#C4AD89]/80 bg-white/50 p-4">
        <p className="text-[9px] tracking-[0.16em] text-[#9B805B]">
          CUSTOMER SHIPPING ADDRESS (ORDERADDRESSDTO)
        </p>
        <div className="mt-3 grid gap-2 text-xs sm:grid-cols-2 md:grid-cols-3">
          <div>
            <span className="text-[#9B805B]">firstName:</span>{" "}
            <span className="font-medium">{localPreview.address?.firstName || "MISSING"}</span>
          </div>
          <div>
            <span className="text-[#9B805B]">lastName:</span>{" "}
            <span className="font-medium">{localPreview.address?.lastName || "—"}</span>
          </div>
          <div>
            <span className="text-[#9B805B]">phone:</span>{" "}
            <span className="font-medium">{localPreview.address?.phone || "MISSING"}</span>
          </div>
          <div>
            <span className="text-[#9B805B]">address1:</span>{" "}
            <span className="font-medium">{localPreview.address?.address1 || "MISSING"}</span>
          </div>
          <div>
            <span className="text-[#9B805B]">address2:</span>{" "}
            <span className="font-medium">{localPreview.address?.address2 || "—"}</span>
          </div>
          <div>
            <span className="text-[#9B805B]">city:</span>{" "}
            <span className="font-medium">{localPreview.address?.city || "MISSING"}</span>
          </div>
          <div>
            <span className="text-[#9B805B]">province:</span>{" "}
            <span className="font-medium">{localPreview.address?.province || "MISSING"}</span>
          </div>
          <div>
            <span className="text-[#9B805B]">zip:</span>{" "}
            <span className="font-medium">{localPreview.address?.zip || "MISSING"}</span>
          </div>
          <div>
            <span className="text-[#9B805B]">country:</span>{" "}
            <span className="font-medium">{localPreview.address?.country || "MISSING"}</span>
          </div>
          <div className="sm:col-span-2 md:col-span-3">
            <span className="text-[#9B805B]">email:</span>{" "}
            <span className="font-medium">{localPreview.address?.email || "—"}</span>
          </div>
        </div>
      </div>

      {/* Yoycol line items */}
      <div className="mt-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-[9px] tracking-[0.16em] text-[#9B805B]">
            YOYCOL LINE ITEMS ({yoycolItems.length})
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={selfStoreKeyword}
              onChange={(e) => setSelfStoreKeyword(e.target.value)}
              placeholder="Filter self-store keyword"
              className="border-b border-[#C4AD89] bg-transparent px-2 py-1 text-xs outline-none"
            />
            <button
              type="button"
              onClick={loadSelfStoreProducts}
              disabled={busy !== ""}
              className="border border-[#22221F] px-3 py-1.5 text-[9px] tracking-[0.12em] disabled:opacity-40"
            >
              {busy === "store-products" ? "LOADING…" : "LOOKUP SELF-STORE PRODUCTS"}
            </button>
          </div>
        </div>

        {selfStoreRows.length > 0 && (
          <div className="mt-3 border border-[#C4AD89]/80 bg-white/70 p-3 text-xs">
            <p className="text-[9px] tracking-[0.14em] text-[#9B805B]">
              YOYCOL SELF-STORE PRODUCTS (READ-ONLY)
            </p>
            <ul className="mt-2 space-y-1.5">
              {selfStoreRows.map((row) => (
                <li key={row.id} className="flex flex-wrap justify-between gap-2">
                  <span className="font-medium">{row.title}</span>
                  <span className="font-mono text-[11px] text-[#22221F]/75">
                    {row.skuCodes.length > 0 ? row.skuCodes.join(", ") : "No SKUs returned"}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {yoycolItems.length === 0 ? (
          <p className="mt-3 border border-[#C4AD89]/80 bg-white/50 p-4 text-xs">
            No Yoycol items exist in this order.
          </p>
        ) : (
          <div className="mt-3 space-y-4">
            {yoycolItems.map((item) => {
              const mapping = mappings[item.lineKey];
              return (
                <div
                  key={item.lineKey}
                  className="border border-[#C4AD89] bg-white/60 p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="font-serif text-lg">{item.description}</p>
                      <p className="mt-1 text-xs">
                        Product: <span className="font-mono">{item.productId}</span> · Size:{" "}
                        <span className="font-semibold">{item.size}</span> · Colour:{" "}
                        <span className="font-semibold">{item.colour}</span> · Qty:{" "}
                        <span className="font-semibold">{item.quantity}</span>
                      </p>
                    </div>
                    <span
                      className={`px-2.5 py-1 text-[9px] font-semibold tracking-[0.12em] ${
                        item.component === "jacket_only"
                          ? "bg-[#EFE6D4] text-[#22221F]"
                          : "border border-[#C4AD89] text-[#22221F]"
                      }`}
                    >
                      {item.component === "jacket_only"
                        ? "JACKET ONLY — SUIT SPLIT"
                        : "FULL GARMENT"}
                    </span>
                  </div>
                  {item.excludedComponent && (
                    <p className="mt-2 text-[11px] font-medium text-[#7A5E35]">
                      Excluded from Yoycol: {item.excludedComponent}
                    </p>
                  )}

                  {mapping?.skuCode && (
                    <p className="mt-3 border-l-2 border-[#9B805B] bg-[#EFE6D4]/70 px-3 py-2 text-[11px] leading-5 text-[#51432F]">
                      Prefilled from a previously verified Yoycol catalogue lookup. This is the White supplier-base variant only; it does not confirm that the Maison Évrand {item.colour} artwork is attached. The design code or actual pre-bound product-template setup must still be verified before any live supplier submission.
                    </p>
                  )}

                  {mapping && (
                    <div className="mt-4 grid gap-3 md:grid-cols-2 lg:grid-cols-4">
                      <label className="text-[10px] tracking-[0.12em]">
                        ITEM SOURCE
                        <select
                          value={mapping.source}
                          onChange={(e) =>
                            updateMapping(item.lineKey, {
                              source: e.target.value as YoycolItemSource,
                            })
                          }
                          className="mt-1 w-full border-b border-[#C4AD89] bg-transparent py-2 text-xs outline-none"
                        >
                          <option value="productTemplate">productTemplate</option>
                          <option value="catalog">catalog</option>
                        </select>
                      </label>
                      <label className="text-[10px] tracking-[0.12em]">
                        YOYCOL SKU CODE *
                        <input
                          type="text"
                          value={mapping.skuCode}
                          onChange={(e) =>
                            updateMapping(item.lineKey, { skuCode: e.target.value })
                          }
                          placeholder="Enter exact Yoycol skuCode"
                          className="mt-1 w-full border-b border-[#C4AD89] bg-transparent py-2 font-mono text-xs outline-none"
                        />
                      </label>
                      <label className="text-[10px] tracking-[0.12em]">
                        YOYCOL PRODUCT ID (OPTIONAL)
                        <input
                          type="text"
                          value={mapping.yoycolProductId}
                          onChange={(e) =>
                            updateMapping(item.lineKey, { yoycolProductId: e.target.value })
                          }
                          placeholder="Reference only"
                          className="mt-1 w-full border-b border-[#C4AD89] bg-transparent py-2 font-mono text-xs outline-none"
                        />
                      </label>
                      <label className="text-[10px] tracking-[0.12em]">
                        VARIANT LABEL (OPTIONAL)
                        <input
                          type="text"
                          value={mapping.variantLabel}
                          onChange={(e) =>
                            updateMapping(item.lineKey, { variantLabel: e.target.value })
                          }
                          placeholder="e.g. Black / M"
                          className="mt-1 w-full border-b border-[#C4AD89] bg-transparent py-2 text-xs outline-none"
                        />
                      </label>
                    </div>
                  )}

                  {mapping?.source === "productTemplate" && (
                    <div className="mt-3 grid gap-3 md:grid-cols-2">
                      <label className="text-[10px] tracking-[0.12em]">
                        DESIGN CODE (IF NOT PRE-BOUND)
                        <input
                          type="text"
                          value={mapping.designCode}
                          onChange={(e) =>
                            updateMapping(item.lineKey, { designCode: e.target.value })
                          }
                          placeholder="Exact Yoycol designCode"
                          className="mt-1 w-full border-b border-[#C4AD89] bg-transparent py-2 font-mono text-xs outline-none"
                        />
                      </label>
                      <label className="mt-4 flex cursor-pointer items-center gap-2 text-xs">
                        <input
                          type="checkbox"
                          checked={mapping.preboundVariantConfirmed}
                          onChange={(e) =>
                            updateMapping(item.lineKey, {
                              preboundVariantConfirmed: e.target.checked,
                            })
                          }
                          className="h-4 w-4 accent-[#22221F]"
                        />
                        Confirm this SKU is pre-bound to a product template in Yoycol
                      </label>
                    </div>
                  )}

                  {mapping?.source === "catalog" && (
                    <label className="mt-3 block text-[10px] tracking-[0.12em]">
                      PLACEMENTS JSON ARRAY *
                      <textarea
                        rows={3}
                        value={mapping.placementsJson}
                        onChange={(e) =>
                          updateMapping(item.lineKey, { placementsJson: e.target.value })
                        }
                        className="mt-1 w-full border border-[#C4AD89] bg-white/70 p-2 font-mono text-xs outline-none"
                      />
                    </label>
                  )}

                  {item.lineBlockers.length > 0 && (
                    <ul className="mt-3 space-y-1 text-[11px] text-red-900">
                      {item.lineBlockers.map((msg, i) => (
                        <li key={i}>• {msg}</li>
                      ))}
                    </ul>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Excluded PeaPrint items */}
      {excludedItems.length > 0 && (
        <div className="mt-6 border border-[#C4AD89]/80 bg-[#EFECE5] p-4">
          <p className="text-[9px] tracking-[0.16em] text-[#9B805B]">
            EXCLUDED FROM YOYCOL — HANDLED BY PEAPRINT ({excludedItems.length})
          </p>
          <ul className="mt-2 space-y-1.5 text-xs">
            {excludedItems.map((item, idx) => (
              <li key={item.lineKey + idx}>
                <span className="font-semibold">{item.description}</span> — {item.size} /{" "}
                {item.colour} × {item.quantity}{" "}
                <span className="text-[#22221F]/65">({item.reason})</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Unmapped items */}
      {unmappedItems.length > 0 && (
        <div className="mt-6 border border-red-800/40 bg-red-50 p-4 text-xs text-red-900">
          <p className="text-[9px] font-semibold tracking-[0.16em]">UNMAPPED ITEMS</p>
          <ul className="mt-2 space-y-1">
            {unmappedItems.map((item, idx) => (
              <li key={item.lineKey + idx}>
                {item.name} ({item.productId || "missing ID"}) — {item.reason}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Order & shipping metadata */}
      <div className="mt-6 border border-[#C4AD89]/80 bg-white/50 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-[9px] tracking-[0.16em] text-[#9B805B]">
            ORDER & SHIPPING SETTINGS
          </p>
          <button
            type="button"
            onClick={loadShippingLevels}
            disabled={busy !== ""}
            className="border border-[#22221F] px-3 py-1.5 text-[9px] tracking-[0.12em] disabled:opacity-40"
          >
            {busy === "levels" ? "LOADING…" : "LOAD SHIPPING LEVELS"}
          </button>
        </div>

        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <label className="text-[10px] tracking-[0.12em]">
            STORE ORDER SN (UNIQUE PER API STORE)
            <input
              type="text"
              value={storeOrderSn}
              onChange={(e) => setStoreOrderSn(e.target.value)}
              className="mt-1 w-full border-b border-[#C4AD89] bg-transparent py-2 font-mono text-xs outline-none"
            />
          </label>
          <label className="text-[10px] tracking-[0.12em]">
            SHIPPING LEVEL CODE (OPTIONAL)
            <input
              type="text"
              list="yoycol-shipping-levels-list"
              value={shippingLevelCode}
              onChange={(e) => setShippingLevelCode(e.target.value)}
              placeholder="Select or enter verified code"
              className="mt-1 w-full border-b border-[#C4AD89] bg-transparent py-2 font-mono text-xs outline-none"
            />
            <datalist id="yoycol-shipping-levels-list">
              {shippingLevels.map((level) =>
                level.code ? (
                  <option key={level.id} value={level.code}>
                    {level.name || level.code}
                  </option>
                ) : null,
              )}
            </datalist>
          </label>
          <label className="text-[10px] tracking-[0.12em] md:col-span-2">
            ORDER REMARK (OPTIONAL)
            <input
              type="text"
              value={remark}
              onChange={(e) => setRemark(e.target.value)}
              placeholder={localPreview.yoycol_payload?.remark || ""}
              className="mt-1 w-full border-b border-[#C4AD89] bg-transparent py-2 text-xs outline-none"
            />
          </label>
        </div>

        <label className="mt-4 flex cursor-pointer items-center gap-2 text-xs">
          <input
            type="checkbox"
            checked={autoSwitchShippingLevel}
            onChange={(e) => setAutoSwitchShippingLevel(e.target.checked)}
            className="h-4 w-4 accent-[#22221F]"
          />
          Allow Yoycol to automatically switch shipping level if requested code is unavailable
          (recommended: leave OFF)
        </label>

        {shippingLevels.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2">
            {shippingLevels.map((level) => (
              <button
                key={level.id}
                type="button"
                onClick={() => level.code && setShippingLevelCode(level.code)}
                className="border border-[#C4AD89] bg-white px-2.5 py-1 text-[11px]"
              >
                <span className="font-mono font-semibold">{level.code}</span>
                {level.name ? ` · ${level.name}` : ""}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Blockers & warnings */}
      <div className="mt-6 grid gap-4 md:grid-cols-2">
        <div
          className={`border p-4 text-xs ${
            blockers.length > 0
              ? "border-red-800/40 bg-red-50 text-red-900"
              : "border-emerald-800/30 bg-emerald-50 text-emerald-900"
          }`}
        >
          <p className="text-[9px] font-semibold tracking-[0.16em]">
            VALIDATION BLOCKERS ({blockers.length})
          </p>
          {blockers.length === 0 ? (
            <p className="mt-2">No validation blockers remain.</p>
          ) : (
            <ul className="mt-2 space-y-1">
              {blockers.map((issue, idx) => (
                <li key={issue.code + idx}>• {issue.message}</li>
              ))}
            </ul>
          )}
        </div>
        <div className="border border-[#C4AD89] bg-[#EFE6D4]/50 p-4 text-xs">
          <p className="text-[9px] font-semibold tracking-[0.16em] text-[#7A5E35]">
            OPERATIONAL NOTES ({warnings.length})
          </p>
          <ul className="mt-2 space-y-1">
            {warnings.map((msg, idx) => (
              <li key={idx}>• {msg}</li>
            ))}
          </ul>
        </div>
      </div>

      {/* Server read-only verification actions */}
      <div className="mt-6 flex flex-wrap gap-3">
        <button
          type="button"
          onClick={() => verifyOnServer(false)}
          disabled={busy !== ""}
          className="border border-[#22221F] px-5 py-3 text-[9px] tracking-[0.14em] disabled:opacity-40"
        >
          {busy === "prepare-server" ? "VALIDATING…" : "VALIDATE ON SERVER (NO YOYCOL CALL)"}
        </button>
        <button
          type="button"
          onClick={() => verifyOnServer(true)}
          disabled={busy !== ""}
          className="bg-[#22221F] px-5 py-3 text-[9px] tracking-[0.14em] text-[#F3EFE7] disabled:opacity-40"
        >
          {busy === "verify-yoycol"
            ? "VERIFYING…"
            : "VERIFY WITH YOYCOL (READ-ONLY GET)"}
        </button>
        <button
          type="button"
          onClick={copyPayload}
          className="border border-[#22221F] px-5 py-3 text-[9px] tracking-[0.14em]"
        >
          COPY JSON PAYLOAD
        </button>
      </div>

      {serverResult && (
        <div className="mt-5 border border-[#C4AD89] bg-white/70 p-4 text-xs">
          <p className="text-[9px] font-semibold tracking-[0.16em] text-[#9B805B]">
            SERVER CHECK STATUS
          </p>
          <p className="mt-2">
            Yoycol credentials configured:{" "}
            <span className="font-semibold">
              {serverResult.yoycol_configured ? "Yes" : "No"}
            </span>{" "}
            · Live submission gate (<code>YOYCOL_ORDER_SUBMIT_ENABLED</code>):{" "}
            <span className="font-semibold">
              {serverResult.live_submission_enabled ? "Enabled" : "Disabled (safe default)"}
            </span>{" "}
            · Server ready_to_submit:{" "}
            <span className="font-semibold">
              {serverResult.ready_to_submit ? "Yes" : "No"}
            </span>
          </p>
          {serverResult.yoycol_verification?.attempted && (
            <div className="mt-3 space-y-1 border-t border-[#C4AD89]/60 pt-3">
              <p>
                SKU verification:{" "}
                <span className="font-semibold">
                  {serverResult.yoycol_verification.variants
                    ? serverResult.yoycol_verification.variants.ok
                      ? `Accepted (code ${serverResult.yoycol_verification.variants.yoycol_code})`
                      : `Failed (${serverResult.yoycol_verification.variants.error || serverResult.yoycol_verification.variants.yoycol_message || serverResult.yoycol_verification.variants.yoycol_code})`
                    : "Skipped (no SKU codes entered)"}
                </span>
              </p>
              <p>
                Shipping levels check:{" "}
                <span className="font-semibold">
                  {serverResult.yoycol_verification.shipping_levels?.ok
                    ? `Accepted (code ${serverResult.yoycol_verification.shipping_levels.yoycol_code})`
                    : `Failed (${serverResult.yoycol_verification.shipping_levels?.error || serverResult.yoycol_verification.shipping_levels?.yoycol_message || serverResult.yoycol_verification.shipping_levels?.yoycol_code})`}
                </span>
              </p>
            </div>
          )}
        </div>
      )}

      {/* Exact JSON payload preview */}
      <div className="mt-6">
        <p className="text-[9px] tracking-[0.16em] text-[#9B805B]">
          COMPLETE PAYLOAD PREVIEW — POST /api/2025/open/v4/orders
        </p>
        <pre className="mt-2 max-h-96 overflow-auto border border-[#C4AD89] bg-[#22221F] p-4 font-mono text-[11px] leading-5 text-[#F3EFE7]">
          {payloadJson}
        </pre>
      </div>

      {/* Explicit submission confirmation gate */}
      <div className="mt-6 border border-[#22221F] bg-white/70 p-5">
        <p className="text-[9px] font-semibold tracking-[0.18em] text-[#9B805B]">
          {testMode
            ? "SAFE TEST MODE SUBMISSION CHECK"
            : "EXPLICIT ADMIN CONFIRMATION REQUIRED FOR REAL SUBMISSION"}
        </p>
        {testMode ? (
          <div className="mt-3">
            <p className="text-xs leading-6 text-[#22221F]/80">
              Runs the safe dry-run submission path. It will never call{" "}
              <code className="font-mono">POST /api/2025/open/v4/orders</code>, never charge
              money, never modify D1, and never email customers.
            </p>
            <button
              type="button"
              onClick={runSubmission}
              disabled={busy !== ""}
              className="mt-4 bg-[#22221F] px-6 py-3 text-[10px] tracking-[0.15em] text-[#F3EFE7] disabled:opacity-40"
            >
              {busy === "submit-test"
                ? "SIMULATING…"
                : "RUN SAFE TEST SUBMISSION (SIMULATED)"}
            </button>
          </div>
        ) : (
          <div className="mt-3 space-y-3">
            {!liveSubmissionEnabled && (
              <p className="border border-[#C4AD89] bg-[#EFE6D4] p-3 text-xs">
                Real submission is currently locked by the server because{" "}
                <code className="font-mono">YOYCOL_ORDER_SUBMIT_ENABLED</code> is not set to{" "}
                <code className="font-mono">&quot;true&quot;</code>. Run{" "}
                <strong>VALIDATE ON SERVER</strong> first to inspect the live environment gate.
              </p>
            )}
            <label className="flex cursor-pointer items-start gap-2 text-xs leading-5">
              <input
                type="checkbox"
                checked={confirmChecked}
                onChange={(e) => setConfirmChecked(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-[#22221F]"
              />
              I confirm I have verified the Yoycol SKU code, variant, size, colour, quantity,
              jacket-only suit split, shipping level, and customer delivery address above. I
              understand this creates an unpaid order in Yoycol and does not charge money or
              send customer emails automatically.
            </label>
            <label className="block text-[10px] tracking-[0.12em]">
              TYPE <code className="font-mono font-semibold">{expectedConfirmation}</code> TO
              CONFIRM
              <input
                type="text"
                autoComplete="off"
                value={confirmationText}
                onChange={(e) => setConfirmationText(e.target.value)}
                placeholder={expectedConfirmation}
                className="mt-1 w-full max-w-md border-b border-[#22221F] bg-transparent py-2 font-mono text-xs outline-none"
              />
            </label>
            <button
              type="button"
              onClick={runSubmission}
              disabled={
                busy !== "" ||
                blockers.length > 0 ||
                yoycolItems.length === 0 ||
                !liveSubmissionEnabled ||
                !confirmChecked ||
                confirmationText !== expectedConfirmation
              }
              className="bg-[#22221F] px-6 py-3 text-[10px] tracking-[0.15em] text-[#F3EFE7] disabled:opacity-40"
            >
              {busy === "submit-live"
                ? "SUBMITTING…"
                : "SUBMIT UNPAID ORDER TO YOYCOL"}
            </button>
          </div>
        )}
      </div>

      {error && (
        <p
          role="alert"
          className="mt-4 border border-red-800/30 bg-red-50 p-4 text-xs text-red-900"
        >
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="mt-4 border border-[#C4AD89] bg-white/60 p-4 text-xs">
          {notice}
        </p>
      )}
      {submitResult && (
        <div className="mt-4 border border-[#C4AD89] bg-white/70 p-4 text-xs">
          <p className="text-[9px] font-semibold tracking-[0.15em] text-[#9B805B]">
            {submitResult.simulated ? "SIMULATION RESULT" : "SUBMISSION RESULT"}
          </p>
          <p className="mt-2">
            {submitResult.message || submitResult.note || submitResult.error}
          </p>
          {submitResult.yoycol_data != null && (
            <pre className="mt-3 max-h-48 overflow-auto bg-[#22221F] p-3 font-mono text-[10px] text-[#F3EFE7]">
              {JSON.stringify(submitResult.yoycol_data, null, 2)}
            </pre>
          )}
        </div>
      )}
    </section>
  );
}
