// Preview-only Yoycol quote sync for European Blazer (5368 / 3MOCXZ17).
// Reads all variants, fetches SKU quotes serially, and stores raw + normalized
// results in the Preview D1 database. It never writes to shipping_rate_matrix.

import { yoycolConfigured, yoycolRequest } from "../../../_shared/yoycol.js";

const PRODUCT_ID = "5368";
const PRODUCT_CODE = "3MOCXZ17";
const PRODUCT_NAME = "European Blazer";

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
  });
}

function secureEqual(a, b) {
  if (!a || !b || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function authorized(request, env) {
  const expected = env.ADMIN_REVIEW_TOKEN || "";
  const supplied = request.headers.get("x-admin-review-token") || "";
  return expected.length >= 32 && supplied.length >= 32 && secureEqual(supplied, expected);
}

function isPreview(env) {
  return env.CF_PAGES_BRANCH === "cloudflare-preview";
}

function numberOrNull(value) {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

async function getVariants(env) {
  const result = await yoycolRequest(env, {
    method: "GET",
    path: `/api/2025/open/v4/catalog/products/${PRODUCT_ID}/variants`,
  });
  const code = result.body?.code != null ? String(result.body.code) : null;
  if (result.httpStatus < 200 || result.httpStatus >= 300 || code !== "100000") {
    throw new Error(`Yoycol variants request failed (HTTP ${result.httpStatus}, code ${code || "missing"}).`);
  }
  const data = result.body?.data;
  const variants = Array.isArray(data) ? data : Array.isArray(data?.variants) ? data.variants : [];
  if (!variants.length) throw new Error("Yoycol returned no variants for product 5368.");
  return { raw: result.body, variants };
}

async function getSkuQuotes(env, skuCode) {
  const result = await yoycolRequest(env, {
    method: "GET",
    path: "/api/2025/open/v4/shipping/sku_quotes",
    query: { sku_code: skuCode },
  });
  const code = result.body?.code != null ? String(result.body.code) : null;
  if (result.httpStatus < 200 || result.httpStatus >= 300 || code !== "100000") {
    throw new Error(`Yoycol quote request failed (HTTP ${result.httpStatus}, code ${code || "missing"}).`);
  }
  return result.body;
}

export async function onRequestPost({ request, env }) {
  if (!isPreview(env)) return json({ ok: false, error: "This sync is restricted to the cloudflare-preview branch." }, 403);
  if (!authorized(request, env)) return json({ ok: false, error: "Unauthorized." }, 401);
  if (!env.DB) return json({ ok: false, error: "Preview D1 binding DB is missing." }, 503);
  if (!yoycolConfigured(env)) return json({ ok: false, error: "Yoycol credentials are not configured in Preview." }, 503);

  const checkedAt = new Date().toISOString();
  try {
    const { raw: variantsRaw, variants } = await getVariants(env);
    const runResult = await env.DB.prepare(
      "INSERT INTO yoycol_quote_sync_runs (provider, product_id, product_code, product_name, branch_name, status, variant_count, checked_at, variants_raw_json) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)"
    ).bind("yoycol", PRODUCT_ID, PRODUCT_CODE, PRODUCT_NAME, env.CF_PAGES_BRANCH, "RUNNING", variants.length, checkedAt, JSON.stringify(variantsRaw)).run();
    const runId = runResult.meta?.last_row_id;
    if (!runId) throw new Error("Could not create the Preview sync history record.");

    const summaries = [];
    const pendingWrites = [];
    let quoteRows = 0;
    let failedVariants = 0;

    // Make the supplier requests sequentially, but defer D1 writes and batch them.
    // This avoids one Worker subrequest per quote row, which can exceed the
    // Cloudflare per-invocation subrequest limit for a full product snapshot.
    for (const variant of variants) {
      const skuCode = typeof variant.skuCode === "string" ? variant.skuCode : (typeof variant.sku_code === "string" ? variant.sku_code : "");
      const size = typeof variant.size === "string" ? variant.size : "";
      const title = typeof variant.title === "string" ? variant.title : [variant.color, size].filter(Boolean).join(" / ");
      if (!skuCode) {
        failedVariants++;
        pendingWrites.push(env.DB.prepare(
          "INSERT INTO yoycol_quote_sync_variants (run_id, sku_code, variant_size, variant_title, status, checked_at, raw_response_json) VALUES (?, NULL, ?, ?, 'MISSING_SKU_CODE', ?, NULL)"
        ).bind(runId, size, title, checkedAt));
        summaries.push({ size, sku_code: null, status: "MISSING_SKU_CODE", saved_quote_rows: 0 });
        continue;
      }

      try {
        const quoteRaw = await getSkuQuotes(env, skuCode);
        const regions = Array.isArray(quoteRaw.data) ? quoteRaw.data : Array.isArray(quoteRaw.data?.quotes) ? quoteRaw.data.quotes : [];
        pendingWrites.push(env.DB.prepare(
          "INSERT INTO yoycol_quote_sync_variants (run_id, sku_code, variant_size, variant_title, status, checked_at, raw_response_json) VALUES (?, ?, ?, ?, ?, ?, ?)"
        ).bind(runId, skuCode, size, title, regions.length ? "SUCCESS" : "EMPTY_QUOTES", checkedAt, JSON.stringify(quoteRaw)));

        let savedForVariant = 0;
        for (const region of regions) {
          const levels = Array.isArray(region.levels) ? region.levels : [];
          for (const level of levels) {
            const firstPrice = numberOrNull(level.firstPrice);
            const additionalPrice = numberOrNull(level.additionalPrice);
            const available = firstPrice !== null && additionalPrice !== null ? 1 : 0;
            pendingWrites.push(env.DB.prepare(
              "INSERT INTO yoycol_shipping_quotes (run_id, sku_code, variant_size, region_code, region_name, level_code, level_name, first_item_price, additional_item_price, currency_code, currency_status, quote_status, checked_at, raw_level_json) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, 'UNCONFIRMED', ?, ?, ?)"
            ).bind(
              runId, skuCode, size,
              typeof region.regionCode === "string" ? region.regionCode : null,
              typeof region.regionName === "string" ? region.regionName : null,
              typeof level.levelCode === "string" ? level.levelCode : null,
              typeof level.levelName === "string" ? level.levelName : null,
              firstPrice, additionalPrice,
              available ? "PRICE_RETURNED_CURRENCY_UNCONFIRMED" : "UNAVAILABLE_OR_INCOMPLETE",
              checkedAt, JSON.stringify(level)
            ));
            savedForVariant++;
            quoteRows++;
          }
        }
        summaries.push({ size, sku_code: skuCode, status: regions.length ? "SUCCESS" : "EMPTY_QUOTES", saved_quote_rows: savedForVariant });
      } catch (error) {
        failedVariants++;
        const message = error instanceof Error ? error.message : "Yoycol request failed.";
        pendingWrites.push(env.DB.prepare(
          "INSERT INTO yoycol_quote_sync_variants (run_id, sku_code, variant_size, variant_title, status, error_message, checked_at, raw_response_json) VALUES (?, ?, ?, ?, 'FAILED', ?, ?, NULL)"
        ).bind(runId, skuCode, size, title, message.slice(0, 500), checkedAt));
        summaries.push({ size, sku_code: skuCode, status: "FAILED", error: message, saved_quote_rows: 0 });
      }
      await new Promise(resolve => setTimeout(resolve, 150));
    }

    // D1 batch calls reduce Worker subrequests while keeping each batch modest.
    const BATCH_SIZE = 50;
    for (let index = 0; index < pendingWrites.length; index += BATCH_SIZE) {
      await env.DB.batch(pendingWrites.slice(index, index + BATCH_SIZE));
    }

    const status = failedVariants === 0 ? "SUCCESS" : (failedVariants === variants.length ? "FAILED" : "PARTIAL");
    await env.DB.prepare(
      "UPDATE yoycol_quote_sync_runs SET status = ?, quote_row_count = ?, failed_variant_count = ? WHERE id = ?"
    ).bind(status, quoteRows, failedVariants, runId).run();

    return json({
      ok: true,
      run_id: runId,
      status,
      provider: "yoycol",
      product: { id: PRODUCT_ID, code: PRODUCT_CODE, name: PRODUCT_NAME },
      branch: env.CF_PAGES_BRANCH,
      checked_at: checkedAt,
      variant_count: variants.length,
      quote_row_count: quoteRows,
      failed_variant_count: failedVariants,
      currency: "UNCONFIRMED — Yoycol quote response does not include a currency field",
      region_note: "Yoycol region codes and names are stored exactly as returned; no country mapping is inferred.",
      sales_price_note: "Variant salesPrice is not stored or interpreted as supplier cost.",
      variants: summaries,
    });
  } catch (error) {
    return json({ ok: false, error: error instanceof Error ? error.message : "Yoycol sync failed." }, 502);
  }
}

export async function onRequestGet({ request, env }) {
  if (!isPreview(env)) return json({ ok: false, error: "Preview branch only." }, 403);
  if (!authorized(request, env)) return json({ ok: false, error: "Unauthorized." }, 401);
  if (!env.DB) return json({ ok: false, error: "Preview D1 binding DB is missing." }, 503);
  try {
    const runs = await env.DB.prepare(
      "SELECT id, provider, product_id, product_code, product_name, status, variant_count, quote_row_count, failed_variant_count, checked_at FROM yoycol_quote_sync_runs ORDER BY id DESC LIMIT 10"
    ).all();
    const latest = runs.results?.[0];
    let quotes = { results: [] };
    if (latest) {
      quotes = await env.DB.prepare(
        "SELECT sku_code, variant_size, region_code, region_name, level_code, level_name, first_item_price, additional_item_price, currency_code, currency_status, quote_status, checked_at FROM yoycol_shipping_quotes WHERE run_id = ? ORDER BY variant_size, region_name, level_name"
      ).bind(latest.id).all();
    }
    return json({ ok: true, runs: runs.results || [], latest_quotes: quotes.results || [] });
  } catch {
    return json({ ok: false, error: "Could not read sync history. Confirm Preview migration 0011 has been applied." }, 503);
  }
}
