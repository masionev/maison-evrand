"use client";

import Link from "next/link";
import { useCallback, useMemo, useState, useSyncExternalStore } from "react";
import StoreHeader from "@/components/StoreHeader";
import {
  formatQuoteAmount,
  formatSalesPrice,
  formatTimestamp,
  isValidVerificationTimestamp,
  parseShippingLevelsPayload,
  parseShippingQuotesPayload,
  parseVariantsPayload,
} from "./parsers";

type SupplierTab = "yoycol" | "peaprint";
type VariantLookupMode = "product-id" | "sku-codes";

type SecretPresence = {
  ok: boolean;
  provider: string;
  configured: boolean;
  access_key_present: boolean;
  secret_key_present: boolean;
};

type ConnectionTestResult = {
  ok: boolean;
  provider?: string;
  configured?: boolean;
  checked_at?: string;
  test_endpoint?: string;
  authentication?: string;
  interpretation?: string;
  http_status?: number;
  yoycol_code?: string | null;
  yoycol_message?: string | null;
  shipping_levels_count?: number | null;
  error?: string;
};

type LastSuccessfulVerification = {
  checked_at: string;
  http_status: number | null;
  yoycol_code: string | null;
  shipping_levels_count: number | null;
  test_endpoint: string | null;
};

type LookupEnvelope = {
  ok: boolean;
  provider?: string;
  action?: string;
  upstream_endpoint?: string;
  checked_at?: string;
  http_status?: number;
  yoycol_code?: string | null;
  yoycol_message?: string | null;
  notes?: string[];
  data?: unknown;
  error?: string;
};

// Stores ONLY non-secret verification metadata in this browser so Muse HQ can
// see the latest successful Yoycol check timestamp after a reload. No token,
// credential, cost, stock, or D1 data is ever persisted.
const LAST_VERIFIED_STORAGE_KEY = "maison-evrand-yoycol-last-verified-v1";
const LAST_VERIFIED_EVENT = "maison-evrand-yoycol-verified-updated";

function subscribeLastVerified(onStoreChange: () => void): () => void {
  window.addEventListener("storage", onStoreChange);
  window.addEventListener(LAST_VERIFIED_EVENT, onStoreChange);
  return () => {
    window.removeEventListener("storage", onStoreChange);
    window.removeEventListener(LAST_VERIFIED_EVENT, onStoreChange);
  };
}

function readLastVerifiedSnapshot(): string | null {
  try {
    return window.localStorage.getItem(LAST_VERIFIED_STORAGE_KEY);
  } catch {
    return null;
  }
}

function readLastVerifiedServerSnapshot(): string | null {
  return null;
}

function parseLastVerified(raw: string | null): LastSuccessfulVerification | null {
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) return null;
    const record = parsed as Record<string, unknown>;
    if (!isValidVerificationTimestamp(record.checked_at)) return null;
    return {
      checked_at: record.checked_at,
      http_status: typeof record.http_status === "number" ? record.http_status : null,
      yoycol_code: typeof record.yoycol_code === "string" ? record.yoycol_code : null,
      shipping_levels_count:
        typeof record.shipping_levels_count === "number" ? record.shipping_levels_count : null,
      test_endpoint: typeof record.test_endpoint === "string" ? record.test_endpoint : null,
    };
  } catch {
    return null;
  }
}

async function readJsonSafe(response: Response): Promise<Record<string, unknown>> {
  const text = await response.text();
  if (!text) return {};
  try {
    const parsed: unknown = JSON.parse(text);
    return typeof parsed === "object" && parsed !== null && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : {};
  } catch {
    return {
      error: `Server returned a non-JSON response (HTTP ${response.status}).`,
    };
  }
}

export default function SupplierCentrePage() {
  // Held strictly in React memory; never written to browser storage or URLs.
  const [token, setToken] = useState("");
  const [activeSupplier, setActiveSupplier] = useState<SupplierTab>("yoycol");

  // Yoycol connection verification state
  const [presence, setPresence] = useState<SecretPresence | null>(null);
  const [connectionResult, setConnectionResult] = useState<ConnectionTestResult | null>(null);
  const [lastVerifiedOverride, setLastVerifiedOverride] =
    useState<LastSuccessfulVerification | null>(null);
  const [connectionBusy, setConnectionBusy] = useState(false);
  const [presenceBusy, setPresenceBusy] = useState(false);
  const [connectionError, setConnectionError] = useState("");

  const storedLastVerifiedRaw = useSyncExternalStore(
    subscribeLastVerified,
    readLastVerifiedSnapshot,
    readLastVerifiedServerSnapshot,
  );
  const lastVerified = useMemo(
    () => lastVerifiedOverride ?? parseLastVerified(storedLastVerifiedRaw),
    [lastVerifiedOverride, storedLastVerifiedRaw],
  );

  // Yoycol product-variant lookup state
  const [variantMode, setVariantMode] = useState<VariantLookupMode>("product-id");
  const [productIdInput, setProductIdInput] = useState("");
  const [skuCodesInput, setSkuCodesInput] = useState("");
  const [variantEnvelope, setVariantEnvelope] = useState<LookupEnvelope | null>(null);
  const [variantBusy, setVariantBusy] = useState(false);
  const [variantError, setVariantError] = useState("");

  // Yoycol shipping-quote lookup state
  const [quoteSkuInput, setQuoteSkuInput] = useState("");
  const [quoteEnvelope, setQuoteEnvelope] = useState<LookupEnvelope | null>(null);
  const [quoteBusy, setQuoteBusy] = useState(false);
  const [quoteError, setQuoteError] = useState("");

  // Yoycol shipping levels state (read-only reference)
  const [levelsEnvelope, setLevelsEnvelope] = useState<LookupEnvelope | null>(null);
  const [levelsBusy, setLevelsBusy] = useState(false);
  const [levelsError, setLevelsError] = useState("");

  const requireToken = useCallback((): string | null => {
    const trimmed = token.trim();
    if (trimmed.length < 32) {
      return null;
    }
    return trimmed;
  }, [token]);

  const clearSession = useCallback(() => {
    setToken("");
    setPresence(null);
    setConnectionResult(null);
    setConnectionError("");
    setVariantEnvelope(null);
    setVariantError("");
    setQuoteEnvelope(null);
    setQuoteError("");
    setLevelsEnvelope(null);
    setLevelsError("");
  }, []);

  const checkSecretPresence = useCallback(async () => {
    const adminToken = requireToken();
    if (!adminToken) {
      setConnectionError("Enter the private ADMIN_REVIEW_TOKEN (minimum 32 characters) first.");
      return;
    }
    setPresenceBusy(true);
    setConnectionError("");
    try {
      const response = await fetch("/api/admin/yoycol/test-connection", {
        method: "GET",
        headers: { "x-admin-review-token": adminToken },
        cache: "no-store",
      });
      const data = await readJsonSafe(response);
      if (!response.ok) {
        throw new Error(
          typeof data.error === "string" ? data.error : `Secret check failed (HTTP ${response.status}).`,
        );
      }
      setPresence({
        ok: Boolean(data.ok),
        provider: typeof data.provider === "string" ? data.provider : "yoycol",
        configured: Boolean(data.configured),
        access_key_present: Boolean(data.access_key_present),
        secret_key_present: Boolean(data.secret_key_present),
      });
    } catch (error) {
      setConnectionError(
        error instanceof Error ? error.message : "Could not check Yoycol secret configuration.",
      );
    } finally {
      setPresenceBusy(false);
    }
  }, [requireToken]);

  const testYoycolConnection = useCallback(async () => {
    const adminToken = requireToken();
    if (!adminToken) {
      setConnectionError("Enter the private ADMIN_REVIEW_TOKEN (minimum 32 characters) first.");
      return;
    }
    setConnectionBusy(true);
    setConnectionError("");
    try {
      const response = await fetch("/api/admin/yoycol/test-connection", {
        method: "POST",
        headers: { "x-admin-review-token": adminToken },
        cache: "no-store",
      });
      const data = (await readJsonSafe(response)) as ConnectionTestResult;
      if (response.status === 401 || response.status === 503) {
        setConnectionResult(null);
        throw new Error(data.error || `Request rejected (HTTP ${response.status}).`);
      }

      setConnectionResult({
        ...data,
        ok: response.ok && data.ok === true,
      });

      // Only update the latest successful verification timestamp when Yoycol
      // returned HTTP 200 and code 100000 (data.ok === true).
      if (response.ok && data.ok === true && isValidVerificationTimestamp(data.checked_at)) {
        const record: LastSuccessfulVerification = {
          checked_at: data.checked_at,
          http_status: typeof data.http_status === "number" ? data.http_status : response.status,
          yoycol_code: typeof data.yoycol_code === "string" ? data.yoycol_code : null,
          shipping_levels_count:
            typeof data.shipping_levels_count === "number" ? data.shipping_levels_count : null,
          test_endpoint: typeof data.test_endpoint === "string" ? data.test_endpoint : null,
        };
        setLastVerifiedOverride(record);
        try {
          window.localStorage.setItem(LAST_VERIFIED_STORAGE_KEY, JSON.stringify(record));
          window.dispatchEvent(new Event(LAST_VERIFIED_EVENT));
        } catch {
          // Non-fatal if browser blocks localStorage.
        }
      }
    } catch (error) {
      setConnectionError(
        error instanceof Error ? error.message : "Could not run the Yoycol connection test.",
      );
    } finally {
      setConnectionBusy(false);
    }
  }, [requireToken]);

  const fetchVariants = useCallback(async () => {
    const adminToken = requireToken();
    if (!adminToken) {
      setVariantError("Enter the private ADMIN_REVIEW_TOKEN (minimum 32 characters) first.");
      return;
    }

    const params = new URLSearchParams();
    if (variantMode === "product-id") {
      const productId = productIdInput.trim();
      if (!/^\d{1,20}$/.test(productId)) {
        setVariantError("Enter a numeric Yoycol product ID (for example 5368).");
        return;
      }
      params.set("action", "product-variants");
      params.set("product_id", productId);
    } else {
      const skuCodes = skuCodesInput.trim();
      if (!skuCodes || skuCodes.length > 500 || !/^[A-Za-z0-9._,-]+$/.test(skuCodes)) {
        setVariantError("Enter one or more comma-separated Yoycol SKU codes.");
        return;
      }
      params.set("action", "variants-by-sku");
      params.set("sku_codes", skuCodes);
    }

    setVariantBusy(true);
    setVariantError("");
    try {
      const response = await fetch(`/api/admin/yoycol/lookup?${params.toString()}`, {
        method: "GET",
        headers: { "x-admin-review-token": adminToken },
        cache: "no-store",
      });
      const data = (await readJsonSafe(response)) as LookupEnvelope;
      if (response.status === 400 || response.status === 401 || response.status === 503) {
        setVariantEnvelope(null);
        throw new Error(data.error || `Lookup failed (HTTP ${response.status}).`);
      }
      setVariantEnvelope({ ...data, ok: response.ok && data.ok === true });
      if (!response.ok || data.ok !== true) {
        setVariantError(
          data.yoycol_message || data.error || `Yoycol lookup returned HTTP ${response.status}.`,
        );
      }
    } catch (error) {
      setVariantError(
        error instanceof Error ? error.message : "Could not retrieve Yoycol variants.",
      );
    } finally {
      setVariantBusy(false);
    }
  }, [productIdInput, requireToken, skuCodesInput, variantMode]);

  const fetchShippingQuotes = useCallback(
    async (skuOverride?: string) => {
      const adminToken = requireToken();
      if (!adminToken) {
        setQuoteError("Enter the private ADMIN_REVIEW_TOKEN (minimum 32 characters) first.");
        return;
      }
      const skuCode = (skuOverride ?? quoteSkuInput).trim();
      if (!skuCode || skuCode.length > 100 || !/^[A-Za-z0-9._-]+$/.test(skuCode)) {
        setQuoteError("Enter a single valid Yoycol SKU code.");
        return;
      }
      if (skuOverride) setQuoteSkuInput(skuCode);

      setQuoteBusy(true);
      setQuoteError("");
      try {
        const params = new URLSearchParams({ action: "sku-quotes", sku_code: skuCode });
        const response = await fetch(`/api/admin/yoycol/lookup?${params.toString()}`, {
          method: "GET",
          headers: { "x-admin-review-token": adminToken },
          cache: "no-store",
        });
        const data = (await readJsonSafe(response)) as LookupEnvelope;
        if (response.status === 400 || response.status === 401 || response.status === 503) {
          setQuoteEnvelope(null);
          throw new Error(data.error || `Shipping quote lookup failed (HTTP ${response.status}).`);
        }
        setQuoteEnvelope({ ...data, ok: response.ok && data.ok === true });
        if (!response.ok || data.ok !== true) {
          setQuoteError(
            data.yoycol_message ||
              data.error ||
              `Yoycol shipping quote request returned HTTP ${response.status}.`,
          );
        }
      } catch (error) {
        setQuoteError(
          error instanceof Error ? error.message : "Could not retrieve Yoycol shipping quotes.",
        );
      } finally {
        setQuoteBusy(false);
      }
    },
    [quoteSkuInput, requireToken],
  );

  const fetchShippingLevels = useCallback(async () => {
    const adminToken = requireToken();
    if (!adminToken) {
      setLevelsError("Enter the private ADMIN_REVIEW_TOKEN (minimum 32 characters) first.");
      return;
    }
    setLevelsBusy(true);
    setLevelsError("");
    try {
      const response = await fetch("/api/admin/yoycol/lookup?action=shipping-levels", {
        method: "GET",
        headers: { "x-admin-review-token": adminToken },
        cache: "no-store",
      });
      const data = (await readJsonSafe(response)) as LookupEnvelope;
      if (response.status === 400 || response.status === 401 || response.status === 503) {
        setLevelsEnvelope(null);
        throw new Error(data.error || `Shipping levels lookup failed (HTTP ${response.status}).`);
      }
      setLevelsEnvelope({ ...data, ok: response.ok && data.ok === true });
      if (!response.ok || data.ok !== true) {
        setLevelsError(
          data.yoycol_message ||
            data.error ||
            `Yoycol shipping levels request returned HTTP ${response.status}.`,
        );
      }
    } catch (error) {
      setLevelsError(
        error instanceof Error ? error.message : "Could not retrieve Yoycol shipping levels.",
      );
    } finally {
      setLevelsBusy(false);
    }
  }, [requireToken]);

  const parsedVariants = useMemo(
    () => (variantEnvelope?.ok ? parseVariantsPayload(variantEnvelope.data) : []),
    [variantEnvelope],
  );
  const parsedQuotes = useMemo(
    () => (quoteEnvelope?.ok ? parseShippingQuotesPayload(quoteEnvelope.data) : null),
    [quoteEnvelope],
  );
  const parsedLevels = useMemo(
    () => (levelsEnvelope?.ok ? parseShippingLevelsPayload(levelsEnvelope.data) : []),
    [levelsEnvelope],
  );

  const handleInspectSkuQuote = useCallback(
    (skuCode: string) => {
      void fetchShippingQuotes(skuCode);
      const section = document.getElementById("yoycol-shipping-quotes");
      if (section) section.scrollIntoView({ behavior: "smooth", block: "start" });
    },
    [fetchShippingQuotes],
  );

  const tokenReady = token.trim().length >= 32;

  return (
    <main className="min-h-screen bg-[#F3EFE7] text-[#22221F]">
      <StoreHeader />
      <section className="mx-auto max-w-6xl px-6 py-12 md:py-14">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-[9px] tracking-[0.25em] text-[#927b5e]">
              PRIVATE ADMINISTRATION · MUSE HQ
            </p>
            <h1 className="mt-3 font-serif text-4xl">Supplier Centre.</h1>
            <p className="mt-4 max-w-2xl text-sm leading-7 text-[#716b61]">
              Read-only supplier diagnostics for Maison Évrand Preview and operations review.
              Yoycol and PeaPrint are strictly isolated. Lookups never place supplier orders,
              initiate payments, or overwrite cost records, stock, or financial figures.
            </p>
          </div>
          <nav aria-label="Admin sections" className="flex flex-wrap gap-2 text-xs">
            <Link href="/admin/enquiries" className="border border-[#C4AD89] px-3 py-2 hover:border-[#22221F]">
              ENQUIRIES
            </Link>
            <Link href="/admin/reviews" className="border border-[#C4AD89] px-3 py-2 hover:border-[#22221F]">
              REVIEWS
            </Link>
            <span className="border border-[#22221F] bg-[#22221F] px-3 py-2 text-[#F3EFE7]">
              SUPPLIERS
            </span>
          </nav>
        </div>

        <div className="mt-6 flex flex-wrap gap-2 text-[10px] tracking-[0.14em]">
          <span className="border border-[#22221F]/30 px-2.5 py-1">READ-ONLY</span>
          <span className="border border-[#22221F]/30 px-2.5 py-1">NO SUPPLIER ORDERS OR PAYMENTS</span>
          <span className="border border-[#22221F]/30 px-2.5 py-1">NO AUTOMATIC COST / STOCK OVERWRITES</span>
          <span className="border border-[#C4AD89] px-2.5 py-1 text-[#716b61]">NO D1 WRITES</span>
        </div>

        {/* Private Admin Token bar */}
        <div className="mt-8 border border-[#C4AD89] p-5">
          <div className="flex flex-wrap items-end gap-4">
            <label className="min-w-[260px] flex-1 text-xs tracking-wider">
              PRIVATE ADMIN TOKEN
              <input
                type="password"
                autoComplete="off"
                spellCheck={false}
                value={token}
                onChange={(e) => setToken(e.target.value)}
                placeholder="Paste Cloudflare ADMIN_REVIEW_TOKEN (32+ characters)"
                className="mt-2 block w-full border border-[#C4AD89] bg-transparent px-4 py-3 text-sm tracking-normal outline-none focus:border-[#22221F]"
              />
            </label>
            <button
              type="button"
              onClick={clearSession}
              className="border border-[#C4AD89] px-4 py-3 text-xs tracking-[0.12em] hover:border-[#22221F]"
            >
              CLEAR TOKEN &amp; RESULTS
            </button>
          </div>
          <p className="mt-3 text-xs leading-6 text-[#716b61]">
            Held in memory for this page session only and sent exclusively in the{" "}
            <code className="font-mono text-[11px] text-[#22221F]">x-admin-review-token</code>{" "}
            request header to server-side{" "}
            <code className="font-mono text-[11px] text-[#22221F]">/api/admin/yoycol/*</code>{" "}
            endpoints. Never stored in the browser or bundled into client code.
            {!tokenReady && token.length > 0 && (
              <span className="ml-2 text-red-900">Enter at least 32 characters.</span>
            )}
          </p>
        </div>

        {/* Supplier isolation tabs */}
        <div
          role="tablist"
          aria-label="Suppliers"
          className="mt-8 flex flex-wrap gap-2 border-b border-[#C4AD89] pb-4"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeSupplier === "yoycol"}
            onClick={() => setActiveSupplier("yoycol")}
            className={
              activeSupplier === "yoycol"
                ? "border border-[#22221F] bg-[#22221F] px-5 py-2.5 text-xs tracking-[0.16em] text-[#F3EFE7]"
                : "border border-[#C4AD89] px-5 py-2.5 text-xs tracking-[0.16em] hover:border-[#22221F]"
            }
          >
            YOYCOL (API CONNECTED · READ-ONLY)
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeSupplier === "peaprint"}
            onClick={() => setActiveSupplier("peaprint")}
            className={
              activeSupplier === "peaprint"
                ? "border border-[#22221F] bg-[#22221F] px-5 py-2.5 text-xs tracking-[0.16em] text-[#F3EFE7]"
                : "border border-[#C4AD89] px-5 py-2.5 text-xs tracking-[0.16em] hover:border-[#22221F]"
            }
          >
            PEAPRINT (SEPARATE · MANUAL ONLY)
          </button>
        </div>

        {activeSupplier === "yoycol" && (
          <div role="tabpanel" aria-label="Yoycol supplier panel" className="mt-8 space-y-8">
            {/* 1. Connection & latest verification timestamp */}
            <section className="border border-[#C4AD89] p-5 md:p-7">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="text-[10px] tracking-[0.2em] text-[#927b5e]">
                    SUPPLIER: YOYCOL · AUTHENTICATION &amp; DIAGNOSTICS
                  </p>
                  <h2 className="mt-2 font-serif text-2xl">Connection verification</h2>
                  <p className="mt-2 max-w-2xl text-xs leading-6 text-[#716b61]">
                    Calls the existing server-side endpoint{" "}
                    <code className="font-mono text-[11px] text-[#22221F]">
                      /api/admin/yoycol/test-connection
                    </code>
                    . Yoycol signing keys remain strictly on the server.
                  </p>
                </div>
                <div className="min-w-[240px] border border-[#C4AD89] bg-[#EFE9DD] p-4">
                  <p className="text-[9px] tracking-[0.2em] text-[#927b5e]">
                    LATEST SUCCESSFUL VERIFICATION
                  </p>
                  {lastVerified ? (
                    <div className="mt-2 space-y-1">
                      <p className="font-sans text-sm font-semibold tabular-nums text-[#22221F]">
                        {formatTimestamp(lastVerified.checked_at)}
                      </p>
                      <p className="break-all font-mono text-[11px] text-[#716b61]">
                        {lastVerified.checked_at}
                      </p>
                      <p className="text-[11px] text-[#716b61]">
                        HTTP {lastVerified.http_status ?? "—"} · code{" "}
                        {lastVerified.yoycol_code ?? "—"}
                        {lastVerified.shipping_levels_count !== null
                          ? ` · ${lastVerified.shipping_levels_count} shipping levels`
                          : ""}
                      </p>
                    </div>
                  ) : (
                    <p className="mt-2 text-xs text-[#716b61]">
                      No successful verification recorded in this browser yet.
                    </p>
                  )}
                  <p className="mt-2 border-t border-[#C4AD89]/60 pt-2 text-[10px] leading-4 text-[#716b61]">
                    Stored locally in this browser only — no server or D1 record is modified.
                  </p>
                </div>
              </div>

              <div className="mt-5 flex flex-wrap gap-3">
                <button
                  type="button"
                  disabled={connectionBusy}
                  onClick={testYoycolConnection}
                  className="border border-[#22221F] bg-[#22221F] px-5 py-3 text-xs tracking-[0.14em] text-[#F3EFE7] disabled:opacity-50"
                >
                  {connectionBusy ? "TESTING…" : "TEST YOYCOL CONNECTION"}
                </button>
                <button
                  type="button"
                  disabled={presenceBusy}
                  onClick={checkSecretPresence}
                  className="border border-[#22221F] px-5 py-3 text-xs tracking-[0.14em] disabled:opacity-50"
                >
                  {presenceBusy ? "CHECKING…" : "CHECK SECRET PRESENCE"}
                </button>
              </div>

              {connectionError && (
                <p
                  role="alert"
                  className="mt-4 border border-red-800/30 bg-red-50 p-4 text-sm text-red-900"
                >
                  {connectionError}
                </p>
              )}

              {presence && (
                <div className="mt-5 grid gap-3 border-t border-[#C4AD89] pt-4 text-xs sm:grid-cols-3">
                  <div>
                    <p className="text-[#716b61]">Yoycol configured</p>
                    <p className="mt-1 font-semibold">{presence.configured ? "Yes" : "No"}</p>
                  </div>
                  <div>
                    <p className="text-[#716b61]">YOYCOL_ACCESS_KEY</p>
                    <p className="mt-1 font-semibold">
                      {presence.access_key_present ? "Present (hidden)" : "Missing"}
                    </p>
                  </div>
                  <div>
                    <p className="text-[#716b61]">YOYCOL_SECRET_KEY</p>
                    <p className="mt-1 font-semibold">
                      {presence.secret_key_present ? "Present (hidden)" : "Missing"}
                    </p>
                  </div>
                </div>
              )}

              {connectionResult && (
                <div
                  role="status"
                  className={
                    connectionResult.ok
                      ? "mt-5 border border-emerald-900/30 bg-emerald-50/70 p-4 text-sm"
                      : "mt-5 border border-amber-900/30 bg-amber-50/80 p-4 text-sm"
                  }
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-semibold">
                      {connectionResult.ok
                        ? "Yoycol connection verified"
                        : "Yoycol test did not return a full success"}
                    </p>
                    {connectionResult.checked_at && (
                      <span className="font-mono text-xs text-[#716b61]">
                        {connectionResult.checked_at}
                      </span>
                    )}
                  </div>
                  {connectionResult.interpretation && (
                    <p className="mt-2 leading-6">{connectionResult.interpretation}</p>
                  )}
                  {connectionResult.error && (
                    <p className="mt-2 leading-6 text-red-900">{connectionResult.error}</p>
                  )}
                  <dl className="mt-3 grid gap-2 border-t border-[#22221F]/10 pt-3 text-xs sm:grid-cols-2 md:grid-cols-4">
                    <div>
                      <dt className="text-[#716b61]">Authentication</dt>
                      <dd className="font-semibold">{connectionResult.authentication ?? "—"}</dd>
                    </div>
                    <div>
                      <dt className="text-[#716b61]">HTTP status</dt>
                      <dd className="font-semibold tabular-nums">
                        {connectionResult.http_status ?? "—"}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[#716b61]">Yoycol code</dt>
                      <dd className="font-semibold font-mono">
                        {connectionResult.yoycol_code ?? "—"}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[#716b61]">Shipping levels</dt>
                      <dd className="font-semibold tabular-nums">
                        {connectionResult.shipping_levels_count ?? "—"}
                      </dd>
                    </div>
                  </dl>
                  {connectionResult.yoycol_message && (
                    <p className="mt-2 text-xs text-[#716b61]">
                      Yoycol message: {connectionResult.yoycol_message}
                    </p>
                  )}
                </div>
              )}
            </section>

            {/* 2. Product Variants Lookup */}
            <section className="border border-[#C4AD89] p-5 md:p-7">
              <p className="text-[10px] tracking-[0.2em] text-[#927b5e]">
                SUPPLIER: YOYCOL · READ-ONLY CATALOGUE LOOKUP
              </p>
              <h2 className="mt-2 font-serif text-2xl">Product variants</h2>
              <p className="mt-2 max-w-3xl text-xs leading-6 text-[#716b61]">
                Uses{" "}
                <code className="font-mono text-[11px] text-[#22221F]">
                  /api/admin/yoycol/lookup
                </code>{" "}
                to retrieve sizes, SKU codes,{" "}
                <code className="font-mono text-[11px] text-[#22221F]">salesPrice</code>, and online
                status directly from Yoycol.{" "}
                <strong>
                  Do not treat <code className="font-mono text-[11px]">salesPrice</code> as
                  confirmed supplier cost
                </strong>{" "}
                until verified with Yoycol.
              </p>

              <div className="mt-5 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setVariantMode("product-id")}
                  className={
                    variantMode === "product-id"
                      ? "border border-[#22221F] bg-[#22221F] px-3.5 py-2 text-xs tracking-[0.12em] text-[#F3EFE7]"
                      : "border border-[#C4AD89] px-3.5 py-2 text-xs tracking-[0.12em]"
                  }
                >
                  BY PRODUCT ID
                </button>
                <button
                  type="button"
                  onClick={() => setVariantMode("sku-codes")}
                  className={
                    variantMode === "sku-codes"
                      ? "border border-[#22221F] bg-[#22221F] px-3.5 py-2 text-xs tracking-[0.12em] text-[#F3EFE7]"
                      : "border border-[#C4AD89] px-3.5 py-2 text-xs tracking-[0.12em]"
                  }
                >
                  BY SKU CODES
                </button>
              </div>

              <div className="mt-4 flex flex-wrap items-end gap-3">
                {variantMode === "product-id" ? (
                  <label className="min-w-[220px] flex-1 max-w-sm text-xs tracking-wider">
                    YOYCOL PRODUCT ID
                    <input
                      type="text"
                      inputMode="numeric"
                      value={productIdInput}
                      onChange={(e) => setProductIdInput(e.target.value)}
                      placeholder="e.g. 5368"
                      className="mt-2 block w-full border border-[#C4AD89] bg-transparent px-4 py-3 text-sm tracking-normal outline-none focus:border-[#22221F]"
                    />
                  </label>
                ) : (
                  <label className="min-w-[260px] flex-1 max-w-xl text-xs tracking-wider">
                    YOYCOL SKU CODES (COMMA-SEPARATED)
                    <input
                      type="text"
                      value={skuCodesInput}
                      onChange={(e) => setSkuCodesInput(e.target.value)}
                      placeholder="e.g. SKU0001,SKU0002"
                      className="mt-2 block w-full border border-[#C4AD89] bg-transparent px-4 py-3 text-sm tracking-normal outline-none focus:border-[#22221F]"
                    />
                  </label>
                )}
                <button
                  type="button"
                  disabled={variantBusy}
                  onClick={fetchVariants}
                  className="border border-[#22221F] bg-[#22221F] px-5 py-3 text-xs tracking-[0.14em] text-[#F3EFE7] disabled:opacity-50"
                >
                  {variantBusy ? "RETRIEVING…" : "RETRIEVE VARIANTS"}
                </button>
              </div>

              {variantError && (
                <p
                  role="alert"
                  className="mt-4 border border-red-800/30 bg-red-50 p-4 text-sm text-red-900"
                >
                  {variantError}
                </p>
              )}

              {variantEnvelope && (
                <div className="mt-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#C4AD89]/60 pb-3 text-xs text-[#716b61]">
                    <span className="font-mono">{variantEnvelope.upstream_endpoint || "—"}</span>
                    <span>
                      HTTP {variantEnvelope.http_status ?? "—"} · code{" "}
                      {variantEnvelope.yoycol_code ?? "—"}
                      {variantEnvelope.checked_at
                        ? ` · ${formatTimestamp(variantEnvelope.checked_at)}`
                        : ""}
                    </span>
                  </div>

                  {variantEnvelope.notes && variantEnvelope.notes.length > 0 && (
                    <div className="border-l-2 border-[#C4AD89] pl-4 text-xs leading-6 text-[#716b61]">
                      {variantEnvelope.notes.map((note, idx) => (
                        <p key={idx}>{note}</p>
                      ))}
                    </div>
                  )}

                  {variantEnvelope.ok && parsedVariants.length > 0 ? (
                    <div className="overflow-x-auto border border-[#C4AD89]">
                      <table className="min-w-full border-collapse text-left text-sm">
                        <thead className="bg-[#EFE9DD] text-[10px] tracking-[0.16em] text-[#716b61]">
                          <tr>
                            <th className="border-b border-[#C4AD89] px-4 py-3 font-medium">SIZE</th>
                            <th className="border-b border-[#C4AD89] px-4 py-3 font-medium">SKU CODE</th>
                            <th className="border-b border-[#C4AD89] px-4 py-3 font-medium">
                              SALES PRICE (NOT COST)
                            </th>
                            <th className="border-b border-[#C4AD89] px-4 py-3 font-medium">
                              ONLINE STATUS
                            </th>
                            <th className="border-b border-[#C4AD89] px-4 py-3 font-medium">
                              SHIPPING QUOTE
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {parsedVariants.map((variant) => (
                            <tr key={variant.id} className="border-b border-[#C4AD89]/50 last:border-b-0">
                              <td className="px-4 py-3 font-medium">
                                {variant.size ?? "Not returned"}
                                {variant.variantLabel && variant.variantLabel !== variant.size && (
                                  <span className="block text-xs font-normal text-[#716b61]">
                                    {variant.variantLabel}
                                  </span>
                                )}
                              </td>
                              <td className="px-4 py-3 font-mono text-xs">
                                {variant.skuCode ?? "Not returned"}
                              </td>
                              <td className="px-4 py-3 tabular-nums">
                                <span className="font-semibold">
                                  {formatSalesPrice(variant.salesPriceRaw, variant.salesPriceCurrency)}
                                </span>
                                {variant.realPriceRaw !== null && (
                                  <span className="block text-xs text-[#716b61]">
                                    realPrice:{" "}
                                    {formatSalesPrice(
                                      variant.realPriceRaw,
                                      variant.salesPriceCurrency,
                                    )}
                                  </span>
                                )}
                              </td>
                              <td className="px-4 py-3">
                                <span
                                  className={
                                    variant.onlineStatusTone === "online"
                                      ? "inline-block border border-emerald-900/30 bg-emerald-50 px-2.5 py-1 text-xs text-emerald-900"
                                      : variant.onlineStatusTone === "offline"
                                        ? "inline-block border border-red-900/30 bg-red-50 px-2.5 py-1 text-xs text-red-900"
                                        : "inline-block border border-[#C4AD89] px-2.5 py-1 text-xs text-[#716b61]"
                                  }
                                >
                                  {variant.onlineStatusLabel}
                                </span>
                              </td>
                              <td className="px-4 py-3">
                                {(() => {
                                  const sku = variant.skuCode;
                                  return sku ? (
                                    <button
                                      type="button"
                                      disabled={quoteBusy}
                                      onClick={() => handleInspectSkuQuote(sku)}
                                      className="border border-[#C4AD89] px-3 py-1.5 text-[10px] tracking-[0.14em] hover:border-[#22221F] disabled:opacity-50"
                                    >
                                      CHECK QUOTE
                                    </button>
                                  ) : (
                                    <span className="text-xs text-[#716b61]">No SKU</span>
                                  );
                                })()}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : variantEnvelope.ok ? (
                    <p className="border border-[#C4AD89] p-4 text-sm text-[#716b61]">
                      No structured variant rows were parsed from this response. Expand the raw
                      response below to inspect the exact payload returned by Yoycol.
                    </p>
                  ) : null}

                  <details className="border border-[#C4AD89]/70 p-4">
                    <summary className="cursor-pointer text-xs tracking-[0.14em] text-[#716b61]">
                      RAW API RESPONSE (READ-ONLY)
                    </summary>
                    <pre className="mt-3 max-h-96 overflow-auto bg-[#EFE9DD] p-3 font-mono text-[11px] leading-5">
                      {JSON.stringify(variantEnvelope, null, 2)}
                    </pre>
                  </details>
                </div>
              )}
            </section>

            {/* 3. Shipping Quotes Lookup */}
            <section id="yoycol-shipping-quotes" className="border border-[#C4AD89] p-5 md:p-7">
              <p className="text-[10px] tracking-[0.2em] text-[#927b5e]">
                SUPPLIER: YOYCOL · READ-ONLY SHIPPING QUOTES
              </p>
              <h2 className="mt-2 font-serif text-2xl">SKU shipping quotes</h2>
              <p className="mt-2 max-w-3xl text-xs leading-6 text-[#716b61]">
                Uses{" "}
                <code className="font-mono text-[11px] text-[#22221F]">
                  GET /api/admin/yoycol/lookup?action=sku-quotes
                </code>
                . The documented Yoycol quote schema has no country, postcode, quantity, or carrier
                input, and does not include a currency field. Quotes are never written to orders,
                checkout totals, or D1.
              </p>

              <div className="mt-4 flex flex-wrap items-end gap-3">
                <label className="min-w-[240px] flex-1 max-w-md text-xs tracking-wider">
                  YOYCOL SKU CODE
                  <input
                    type="text"
                    value={quoteSkuInput}
                    onChange={(e) => setQuoteSkuInput(e.target.value)}
                    placeholder="Select a variant above or enter SKU code"
                    className="mt-2 block w-full border border-[#C4AD89] bg-transparent px-4 py-3 text-sm tracking-normal outline-none focus:border-[#22221F]"
                  />
                </label>
                <button
                  type="button"
                  disabled={quoteBusy}
                  onClick={() => void fetchShippingQuotes()}
                  className="border border-[#22221F] bg-[#22221F] px-5 py-3 text-xs tracking-[0.14em] text-[#F3EFE7] disabled:opacity-50"
                >
                  {quoteBusy ? "RETRIEVING…" : "RETRIEVE SHIPPING QUOTES"}
                </button>
                <button
                  type="button"
                  disabled={levelsBusy}
                  onClick={fetchShippingLevels}
                  className="border border-[#C4AD89] px-5 py-3 text-xs tracking-[0.14em] hover:border-[#22221F] disabled:opacity-50"
                >
                  {levelsBusy ? "LOADING…" : "LOAD SHIPPING LEVELS"}
                </button>
              </div>

              {quoteError && (
                <p
                  role="alert"
                  className="mt-4 border border-red-800/30 bg-red-50 p-4 text-sm text-red-900"
                >
                  {quoteError}
                </p>
              )}

              {quoteEnvelope && (
                <div className="mt-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#C4AD89]/60 pb-3 text-xs text-[#716b61]">
                    <span className="font-mono">{quoteEnvelope.upstream_endpoint || "—"}</span>
                    <span>
                      HTTP {quoteEnvelope.http_status ?? "—"} · code{" "}
                      {quoteEnvelope.yoycol_code ?? "—"}
                      {quoteEnvelope.checked_at
                        ? ` · ${formatTimestamp(quoteEnvelope.checked_at)}`
                        : ""}
                    </span>
                  </div>

                  {parsedQuotes && (
                    <div
                      role="status"
                      className="border border-amber-900/40 bg-amber-50 p-4 text-sm text-amber-950"
                    >
                      <p className="text-xs font-semibold tracking-[0.14em]">
                        RAW SUPPLIER REFERENCE — NOT A CUSTOMER SHIPPING RATE
                      </p>
                      <p className="mt-1 text-xs leading-6">
                        This lookup does not take a delivery country, postcode, item quantity, or
                        carrier selection. Treat every returned figure as an unconfirmed supplier
                        reference only. It must not be used for checkout, customer quotes, landed-cost
                        calculations, or automatic updates to Maison Évrand supplier records.
                      </p>
                    </div>
                  )}

                  {parsedQuotes?.anyMissingCurrency && (
                    <div
                      role="status"
                      className="border border-amber-900/40 bg-amber-50 p-4 text-sm text-amber-950"
                    >
                      <p className="text-xs font-semibold tracking-[0.14em]">
                        CURRENCY UNCONFIRMED
                      </p>
                      <p className="mt-1 text-xs leading-6">
                        The Yoycol API response did not include a currency field for one or more
                        shipping quote rows. Numeric values are shown as raw figures without a{" "}
                        <code className="font-mono">$</code> or{" "}
                        <code className="font-mono">USD</code> label. Do not assume currency until
                        confirmed with Yoycol.
                      </p>
                    </div>
                  )}

                  {quoteEnvelope.notes && quoteEnvelope.notes.length > 0 && (
                    <div className="border-l-2 border-[#C4AD89] pl-4 text-xs leading-6 text-[#716b61]">
                      {quoteEnvelope.notes.map((note, idx) => (
                        <p key={idx}>{note}</p>
                      ))}
                    </div>
                  )}

                  {quoteEnvelope.ok && parsedQuotes && parsedQuotes.rows.length > 0 ? (
                    <div className="overflow-x-auto border border-[#C4AD89]">
                      <table className="min-w-full border-collapse text-left text-sm">
                        <thead className="bg-[#EFE9DD] text-[10px] tracking-[0.16em] text-[#716b61]">
                          <tr>
                            <th className="border-b border-[#C4AD89] px-4 py-3 font-medium">
                              REGION (AS RETURNED)
                            </th>
                            <th className="border-b border-[#C4AD89] px-4 py-3 font-medium">
                              SHIPPING LEVEL
                            </th>
                            <th className="border-b border-[#C4AD89] px-4 py-3 font-medium">
                              FIRST ITEM
                            </th>
                            <th className="border-b border-[#C4AD89] px-4 py-3 font-medium">
                              ADDITIONAL ITEM
                            </th>
                            <th className="border-b border-[#C4AD89] px-4 py-3 font-medium">
                              CURRENCY
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {parsedQuotes.rows.map((row) => (
                            <tr key={row.id} className="border-b border-[#C4AD89]/50 last:border-b-0">
                              <td className="px-4 py-3">{row.regionLabel ?? "Not returned"}</td>
                              <td className="px-4 py-3">
                                {row.shippingLevelLabel ?? "Not returned"}
                              </td>
                              {row.rawSummary ? (
                                <td colSpan={2} className="px-4 py-3 font-mono text-xs text-[#716b61]">
                                  {row.rawSummary}
                                </td>
                              ) : (
                                <>
                                  <td className="px-4 py-3 font-semibold tabular-nums">
                                    {formatQuoteAmount(row.firstItemFeeRaw, row.currency)}
                                  </td>
                                  <td className="px-4 py-3 tabular-nums">
                                    {formatQuoteAmount(row.additionalItemFeeRaw, row.currency)}
                                  </td>
                                </>
                              )}
                              <td className="px-4 py-3">
                                {row.currency ? (
                                  <span className="inline-block border border-emerald-900/30 bg-emerald-50 px-2.5 py-1 font-mono text-xs text-emerald-900">
                                    {row.currency.toUpperCase()}
                                  </span>
                                ) : (
                                  <span className="inline-block border border-amber-900/40 bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-950">
                                    Unconfirmed
                                  </span>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : quoteEnvelope.ok ? (
                    <p className="border border-[#C4AD89] p-4 text-sm text-[#716b61]">
                      No structured quote rows were parsed from this response. Expand the raw
                      response below to inspect the exact payload returned by Yoycol.
                    </p>
                  ) : null}

                  <details className="border border-[#C4AD89]/70 p-4">
                    <summary className="cursor-pointer text-xs tracking-[0.14em] text-[#716b61]">
                      RAW SHIPPING QUOTE RESPONSE (READ-ONLY)
                    </summary>
                    <pre className="mt-3 max-h-96 overflow-auto bg-[#EFE9DD] p-3 font-mono text-[11px] leading-5">
                      {JSON.stringify(quoteEnvelope, null, 2)}
                    </pre>
                  </details>
                </div>
              )}

              {levelsError && (
                <p
                  role="alert"
                  className="mt-4 border border-red-800/30 bg-red-50 p-4 text-sm text-red-900"
                >
                  {levelsError}
                </p>
              )}

              {levelsEnvelope && (
                <div className="mt-6 space-y-3 border-t border-[#C4AD89] pt-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-serif text-xl">Yoycol shipping levels</h3>
                    <span className="text-xs text-[#716b61]">
                      Code, name and description only (no estimated-days field defined)
                    </span>
                  </div>
                  {levelsEnvelope.ok && parsedLevels.length > 0 ? (
                    <div className="overflow-x-auto border border-[#C4AD89]">
                      <table className="min-w-full border-collapse text-left text-sm">
                        <thead className="bg-[#EFE9DD] text-[10px] tracking-[0.16em] text-[#716b61]">
                          <tr>
                            <th className="border-b border-[#C4AD89] px-4 py-3 font-medium">CODE</th>
                            <th className="border-b border-[#C4AD89] px-4 py-3 font-medium">NAME</th>
                            <th className="border-b border-[#C4AD89] px-4 py-3 font-medium">
                              DESCRIPTION
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {parsedLevels.map((level) => (
                            <tr key={level.id} className="border-b border-[#C4AD89]/50 last:border-b-0">
                              <td className="px-4 py-3 font-mono text-xs">{level.code ?? "—"}</td>
                              <td className="px-4 py-3">{level.name ?? "—"}</td>
                              <td className="px-4 py-3 text-xs text-[#716b61]">
                                {level.description ?? "—"}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : null}
                  <details className="border border-[#C4AD89]/70 p-4">
                    <summary className="cursor-pointer text-xs tracking-[0.14em] text-[#716b61]">
                      RAW SHIPPING LEVELS RESPONSE (READ-ONLY)
                    </summary>
                    <pre className="mt-3 max-h-96 overflow-auto bg-[#EFE9DD] p-3 font-mono text-[11px] leading-5">
                      {JSON.stringify(levelsEnvelope, null, 2)}
                    </pre>
                  </details>
                </div>
              )}
            </section>
          </div>
        )}

        {activeSupplier === "peaprint" && (
          <section
            role="tabpanel"
            aria-label="PeaPrint supplier panel"
            className="mt-8 border border-[#C4AD89] p-5 md:p-7"
          >
            <p className="text-[10px] tracking-[0.2em] text-[#927b5e]">
              SUPPLIER: PEAPRINT · SEPARATE FROM YOYCOL
            </p>
            <h2 className="mt-2 font-serif text-2xl">PeaPrint — manual review only</h2>
            <p className="mt-3 max-w-3xl text-sm leading-7 text-[#716b61]">
              PeaPrint is kept strictly separate from Yoycol. No PeaPrint API integration or
              server-side PeaPrint endpoint is configured in this repository.
            </p>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div className="border border-[#C4AD89] bg-[#EFE9DD] p-4">
                <p className="text-[9px] tracking-[0.2em] text-[#927b5e]">API STATUS</p>
                <p className="mt-2 text-sm font-semibold">Not connected</p>
                <p className="mt-1 text-xs leading-5 text-[#716b61]">
                  Yoycol connection checks, variants, SKUs, and shipping quotes do not apply to
                  PeaPrint and are never shown in this panel.
                </p>
              </div>
              <div className="border border-[#C4AD89] bg-[#EFE9DD] p-4">
                <p className="text-[9px] tracking-[0.2em] text-[#927b5e]">OPERATIONS POLICY</p>
                <p className="mt-2 text-sm font-semibold">Manual verification required</p>
                <p className="mt-1 text-xs leading-5 text-[#716b61]">
                  Verify PeaPrint availability, specifications, item cost, and destination shipping
                  directly in PeaPrint before sending any final quote or payment link.
                </p>
              </div>
            </div>
            <p className="mt-5 border-t border-[#C4AD89] pt-4 text-xs leading-6 text-[#716b61]">
              No PeaPrint supplier records, stock levels, costs, or quotes are invented, cached, or
              modified by this interface.
            </p>
          </section>
        )}

        <p className="mt-10 border-t border-[#C4AD89] pt-5 text-xs leading-6 text-[#716b61]">
          All Supplier Centre lookups are read-only. This interface never places supplier orders,
          never initiates payments, never changes D1 data or schema, and never automatically
          overwrites supplier cost records, stock figures, retail prices, or financial records.
        </p>
      </section>
    </main>
  );
}
