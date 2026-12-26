`use client`;

import Link from "next/link";
import { useState } from "react";
import StoreHeader from "@/components/StoreHeader";

type Result = { [key: string]: unknown };

export default function YoycolLookupPage() {
  const [token, setToken] = useState("");
  const [productId, setProductId] = useState("5368");
  const [skuCode, setSkuCode] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function request(action: "product-variants" | "sku-quotes" | "shipping-levels" | "sync" | "history") {
    if (!token.trim()) { setMessage("Enter your private admin review token."); return; }
    if (action === "sku-quotes" && !skuCode.trim()) { setMessage("Enter a variant SKU code first."); return; }
    setBusy(true); setMessage(""); setResult(null);
    try {
      if (action === "sync" || action === "history") {
        const response = await fetch("/api/admin/yoycol/sync", {
          method: action === "sync" ? "POST" : "GET",
          headers: { "x-admin-review-token": token.trim() },
          cache: "no-store",
        });
        const data = await response.json();
        if (!response.ok || !data.ok) throw new Error(typeof data.error === "string" ? data.error : `Request failed (${response.status})`);
        setResult(data as Result);
        setMessage(action === "sync" ? "Yoycol sync finished and saved to Preview history." : "Preview sync history loaded.");
        return;
      }
      const params = new URLSearchParams({ action });
      if (action === "product-variants") params.set("product_id", productId.trim());
      if (action === "sku-quotes") params.set("sku_code", skuCode.trim());
      const response = await fetch(`/api/admin/yoycol/lookup?${params.toString()}`, {
        method: "GET", headers: { "x-admin-review-token": token.trim() }, cache: "no-store",
      });
      const data = await response.json();
      if (!response.ok) throw new Error(typeof data.error === "string" ? data.error : `Request failed (${response.status})`);
      setResult(data as Result);
      setMessage("Read-only lookup completed.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Request failed.");
    } finally { setBusy(false); }
  }

  return (
    <main className="min-h-screen bg-[#171715] text-[#F3EFE7]">
      <StoreHeader />
      <section className="mx-auto max-w-5xl px-6 py-12 md:px-10">
        <Link href="/admin" className="text-xs tracking-widest text-[#C7B99B]">← ADMIN</Link>
        <p className="mt-8 text-xs tracking-[0.3em] text-[#C7B99B]">SUPPLIER / PREVIEW ONLY</p>
        <h1 className="mt-3 font-serif text-4xl md:text-5xl">Yoycol lookup & sync</h1>
        <p className="mt-4 max-w-2xl text-sm leading-7 text-[#F3EFE7]/70">
          Read supplier data and save quote history to the Preview database only. Currency remains unconfirmed and Yoycol regions are not converted into countries.
        </p>
        <div className="mt-8 max-w-2xl space-y-5 rounded-xl border border-[#8D8068]/50 p-6">
          <label className="block text-sm">Private admin review token
            <input type="password" autoComplete="off" value={token} onChange={e => setToken(e.target.value)} className="mt-2 w-full rounded-md border border-[#8D8068]/60 bg-black/30 px-3 py-3 text-sm outline-none focus:border-[#C7B99B]" placeholder="Enter token here; do not share it" />
          </label>
          <div className="rounded-lg border border-[#C7B99B]/50 bg-black/20 p-4">
            <p className="text-sm font-medium">European Blazer · Yoycol product 5368</p>
            <p className="mt-1 text-xs text-[#F3EFE7]/60">Fetch all variants and every SKU quote, then store a timestamped snapshot in Preview D1.</p>
            <button type="button" disabled={busy} onClick={() => request("sync")} className="mt-4 rounded-md border border-[#C7B99B] px-5 py-3 text-xs tracking-widest text-[#F3EFE7] disabled:opacity-50">
              {busy ? "WORKING…" : "SYNC ALL SIZES"}
            </button>
            <button type="button" disabled={busy} onClick={() => request("history")} className="ml-3 mt-4 rounded-md border border-[#8D8068]/60 px-5 py-3 text-xs tracking-widest text-[#C7B99B] disabled:opacity-50">
              VIEW SAVED HISTORY
            </button>
          </div>
          <div className="border-t border-[#8D8068]/30 pt-5">
            <label className="block text-sm">Yoycol product ID
              <input value={productId} onChange={e => setProductId(e.target.value)} className="mt-2 w-full rounded-md border border-[#8D8068]/60 bg-black/30 px-3 py-3 text-sm outline-none focus:border-[#C7B99B]" />
            </label>
            <button type="button" disabled={busy} onClick={() => request("product-variants")} className="mt-3 rounded-md border border-[#8D8068]/60 px-5 py-3 text-xs tracking-widest text-[#C7B99B] disabled:opacity-50">LOAD PRODUCT VARIANTS</button>
            <label className="mt-5 block text-sm">Variant SKU code
              <input value={skuCode} onChange={e => setSkuCode(e.target.value)} className="mt-2 w-full rounded-md border border-[#8D8068]/60 bg-black/30 px-3 py-3 text-sm outline-none focus:border-[#C7B99B]" placeholder="Paste a SKU from the variants result" />
            </label>
            <button type="button" disabled={busy} onClick={() => request("sku-quotes")} className="mt-3 rounded-md border border-[#8D8068]/60 px-5 py-3 text-xs tracking-widest text-[#C7B99B] disabled:opacity-50">LOAD ONE SKU QUOTE</button>
            <button type="button" disabled={busy} onClick={() => request("shipping-levels")} className="ml-3 mt-3 rounded-md border border-[#8D8068]/60 px-5 py-3 text-xs tracking-widest text-[#C7B99B] disabled:opacity-50">LOAD SHIPPING LEVELS</button>
          </div>
          {message && <p role="status" className="text-sm text-[#C7B99B]">{message}</p>}
        </div>
        {result && <section className="mt-8">
          <h2 className="mb-3 font-serif text-2xl">Yoycol response</h2>
          <pre className="max-h-[620px] overflow-auto whitespace-pre-wrap break-words rounded-xl border border-[#8D8068]/40 bg-black/30 p-5 text-xs leading-6 text-[#F3EFE7]/85">{JSON.stringify(result, null, 2)}</pre>
        </section>}
      </section>
    </main>
  );
}
