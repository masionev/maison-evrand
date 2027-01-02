"use client";

import { useCallback, useState, type FormEvent } from "react";

type Rate = {
  country_code: string;
  product_id: string;
  size: string;
  shipping_minor: number;
  verified_at: string;
  verified_by: string;
  active: number;
};

const COUNTRIES = [
  ["US","United States"],["GB","United Kingdom"],["DE","Germany"],["FR","France"],["IT","Italy"],["ES","Spain"],
  ["NL","Netherlands"],["BE","Belgium"],["IE","Ireland"],["CH","Switzerland"],["AT","Austria"],["SE","Sweden"],
  ["DK","Denmark"],["NO","Norway"],["FI","Finland"],["PT","Portugal"],["PL","Poland"],["GR","Greece"],
  ["CZ","Czechia"],["HU","Hungary"],["RO","Romania"],["BG","Bulgaria"],["HR","Croatia"],["CY","Cyprus"],
  ["EE","Estonia"],["IS","Iceland"],["LV","Latvia"],["LT","Lithuania"],["LU","Luxembourg"],["MT","Malta"],
  ["SK","Slovakia"],["SI","Slovenia"],
] as const;

const PRODUCTS = [
  { id: "blazer-001", name: "European Blazer", sizes: ["XS","S","M","L","XL","2XL","3XL","4XL","5XL"] },
  { id: "suit-001", name: "Signature Tailored Suit", sizes: ["S","M","L","XL","2XL","3XL","4XL"] },
  { id: "trouser-001", name: "Signature Tailored Trousers", sizes: ["2XS","XS","S","M","L","XL","2XL","3XL","4XL"] },
];

const money = (minor: number) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(minor / 100);

export default function AdminShippingRatesPage() {
  const [token, setToken] = useState("");
  const [country, setCountry] = useState("US");
  const [product, setProduct] = useState("blazer-001");
  const [size, setSize] = useState("M");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [rates, setRates] = useState<Rate[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const selectedProduct = PRODUCTS.find((item) => item.id === product) || PRODUCTS[0];

  const loadRates = useCallback(async () => {
    setError(""); setNotice(""); setBusy(true);
    try {
      const response = await fetch("/api/admin/checkout-shipping-rates", {
        headers: { Authorization: "Bearer " + token.trim(), Accept: "application/json" },
        cache: "no-store",
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not load shipping rates.");
      setRates(Array.isArray(data.rates) ? data.rates : []);
      setNotice("Shipping-rate records loaded.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load shipping rates.");
    } finally { setBusy(false); }
  }, [token]);

  const saveRate = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setError(""); setNotice(""); setBusy(true);
    try {
      const response = await fetch("/api/admin/checkout-shipping-rates", {
        method: "POST",
        headers: { Authorization: "Bearer " + token.trim(), "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ country_code: country, product_id: product, size, shipping_usd: amount.trim(), verified_by: note.trim() }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not save this rate.");
      setNotice("Verified shipping rate saved for " + country + " / " + selectedProduct.name + " / " + size + ".");
      setAmount(""); setNote("");
      await loadRates();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save this rate.");
    } finally { setBusy(false); }
  };

  const deactivate = async (rate: Rate) => {
    if (!window.confirm("Deactivate the " + rate.country_code + " " + rate.product_id + " " + rate.size + " shipping rate? New checkouts will no longer use it.")) return;
    setError(""); setNotice(""); setBusy(true);
    try {
      const response = await fetch("/api/admin/checkout-shipping-rates", {
        method: "DELETE",
        headers: { Authorization: "Bearer " + token.trim(), "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ country_code: rate.country_code, product_id: rate.product_id, size: rate.size }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not deactivate this rate.");
      setNotice("Shipping rate deactivated.");
      await loadRates();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not deactivate this rate.");
    } finally { setBusy(false); }
  };

  return (
    <main className="min-h-screen bg-[#F3EFE7] px-4 py-10 text-[#22221F] sm:px-6 md:py-16">
      <div className="mx-auto max-w-5xl">
        <p className="text-[9px] tracking-[0.25em] text-[#927b5e]">PRIVATE ADMINISTRATION</p>
        <h1 className="mt-3 font-serif text-4xl md:text-5xl">Shipping policy & records.</h1>
        <p className="mt-4 max-w-3xl text-sm leading-7 text-[#716b61]">
          Customer checkout now uses a fixed shipping policy: USD 50 for the first product and USD 15 for each additional product in the same order. The same rule applies to all destinations currently supported at checkout. The saved country/product/size rate records below are retained as historical reference only; they no longer determine customer checkout shipping.
        </p>
        <div className="mt-8 border border-[#C4AD89] p-4 sm:p-6">
          <label className="block text-xs tracking-wider">PRIVATE ADMIN API SECRET
            <input type="password" autoComplete="off" value={token} onChange={(e) => setToken(e.target.value)} className="mt-2 min-h-12 w-full border-b border-[#C4AD89] bg-transparent px-2 text-sm outline-none" placeholder="Paste ADMIN_API_SECRET" />
          </label>
          <button type="button" disabled={busy || token.trim().length < 32} onClick={() => void loadRates()} className="mt-4 min-h-11 border border-[#22221F] px-5 text-[10px] tracking-[0.12em] disabled:opacity-40">{busy ? "PLEASE WAIT…" : "LOAD SAVED RATES"}</button>
        </div>

        <form onSubmit={saveRate} className="mt-8 grid gap-5 border border-[#C4AD89] p-4 sm:grid-cols-2 sm:p-6">
          <h2 className="font-serif text-2xl sm:col-span-2">Historical rate records (not used at checkout)</h2>
          <label className="text-xs tracking-wider">DELIVERY COUNTRY
            <select value={country} onChange={(e) => setCountry(e.target.value)} className="mt-2 min-h-12 w-full border-b border-[#C4AD89] bg-transparent px-2 text-sm">{COUNTRIES.map(([code,name]) => <option key={code} value={code}>{name} ({code})</option>)}</select>
          </label>
          <label className="text-xs tracking-wider">PRODUCT
            <select value={product} onChange={(e) => { const next = PRODUCTS.find((item) => item.id === e.target.value) || PRODUCTS[0]; setProduct(next.id); setSize(next.sizes[0]); }} className="mt-2 min-h-12 w-full border-b border-[#C4AD89] bg-transparent px-2 text-sm">{PRODUCTS.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select>
          </label>
          <label className="text-xs tracking-wider">SIZE
            <select value={size} onChange={(e) => setSize(e.target.value)} className="mt-2 min-h-12 w-full border-b border-[#C4AD89] bg-transparent px-2 text-sm">{selectedProduct.sizes.map((item) => <option key={item} value={item}>{item}</option>)}</select>
          </label>
          <label className="text-xs tracking-wider">FINAL SHIPPING AMOUNT (USD)
            <input required inputMode="decimal" pattern="[0-9]+([.][0-9]{1,2})?" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="e.g. 18.50" className="mt-2 min-h-12 w-full border-b border-[#C4AD89] bg-transparent px-2 text-sm" />
          </label>
          <label className="text-xs tracking-wider sm:col-span-2">SUPPLIER VERIFICATION NOTE
            <input required minLength={5} maxLength={160} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Supplier quote reference, date and destination details" className="mt-2 min-h-12 w-full border-b border-[#C4AD89] bg-transparent px-2 text-sm" />
          </label>
          {product === "suit-001" && <p className="text-xs leading-6 text-[#8B3A2B] sm:col-span-2">Important: the suit ships as a Yoycol jacket plus PeaPrint trousers. Enter the combined customer shipping amount only after confirming both supplier shipments. A Yoycol jacket-only quote is not the full suit shipping rate.</p>}
          {product === "trouser-001" && <p className="text-xs leading-6 text-[#8B3A2B] sm:col-span-2">Confirm the PeaPrint shipping amount for this destination and size. Do not use Yoycol shipping figures for PeaPrint trousers.</p>}
          <p className="text-xs leading-6 text-[#716b61] sm:col-span-2">These records are retained for reference and do not change the fixed customer shipping policy. Do not treat them as live checkout rates.</p>
          <button type="submit" disabled={busy || token.trim().length < 32 || !amount || note.trim().length < 5} className="min-h-12 bg-[#22221F] px-5 text-[10px] tracking-[0.12em] text-[#F3EFE7] disabled:opacity-40 sm:col-span-2">{busy ? "SAVING…" : "SAVE HISTORICAL RATE RECORD"}</button>
        </form>

        {error && <p role="alert" className="mt-6 border border-red-800/30 bg-red-50 p-4 text-sm text-red-900">{error}</p>}
        {notice && <p role="status" className="mt-6 border border-[#C4AD89] p-4 text-sm">{notice}</p>}

        <section className="mt-10">
          <h2 className="font-serif text-2xl">Saved rate records</h2>
          <div className="mt-4 overflow-x-auto border border-[#C4AD89]">
            <table className="w-full min-w-[720px] text-left text-xs">
              <thead className="bg-[#E8DECE]"><tr><th className="p-3">Country</th><th className="p-3">Product</th><th className="p-3">Size</th><th className="p-3">Shipping</th><th className="p-3">Verification note</th><th className="p-3">Status</th><th className="p-3">Action</th></tr></thead>
              <tbody>{rates.map((rate) => <tr key={rate.country_code + rate.product_id + rate.size} className="border-t border-[#C4AD89]">
                <td className="p-3">{rate.country_code}</td>
                <td className="p-3">{PRODUCTS.find((item) => item.id === rate.product_id)?.name || rate.product_id}</td>
                <td className="p-3">{rate.size}</td>
                <td className="p-3 tabular-nums">{money(rate.shipping_minor)}</td>
                <td className="max-w-[240px] p-3">{rate.verified_by}<span className="block mt-1 text-[#716b61]">{rate.verified_at}</span></td>
                <td className="p-3">{rate.active ? "ACTIVE" : "INACTIVE"}</td>
                <td className="p-3">{rate.active ? <button type="button" disabled={busy} onClick={() => void deactivate(rate)} className="underline underline-offset-4 disabled:opacity-40">Deactivate</button> : "—"}</td>
              </tr>)}
              {!rates.length && <tr><td className="p-4 text-[#716b61]" colSpan={7}>No saved shipping-rate records loaded.</td></tr>}
              </tbody>
            </table>
          </div>
        </section>
        <p className="mt-8 border-t border-[#C4AD89] pt-5 text-xs leading-6 text-[#716b61]">Preview first. Confirm this page is using the Preview database before saving rates. Do not enter supplier order or payment credentials here. Production remains separate.</p>
        <a href="/admin/orders" className="mt-6 inline-block text-[10px] tracking-[0.12em] underline underline-offset-4">RETURN TO ORDERS</a>
      </div>
    </main>
  );
}
