"use client";

import Link from "next/link";
import { useState } from "react";
import StoreHeader from "@/components/StoreHeader";

const countries = [
  ["US","United States"],["GB","United Kingdom"],["CH","Switzerland"],["NO","Norway"],["IS","Iceland"],["AT","Austria"],["BE","Belgium"],["BG","Bulgaria"],["HR","Croatia"],["CY","Cyprus"],["CZ","Czechia"],["DK","Denmark"],["EE","Estonia"],["FI","Finland"],["FR","France"],["DE","Germany"],["GR","Greece"],["HU","Hungary"],["IE","Ireland"],["IT","Italy"],["LV","Latvia"],["LT","Lithuania"],["LU","Luxembourg"],["MT","Malta"],["NL","Netherlands"],["PL","Poland"],["PT","Portugal"],["RO","Romania"],["SK","Slovakia"],["SI","Slovenia"],["ES","Spain"],["SE","Sweden"]
] as const;
const products = [
  ["blazer-001","European Blazer"],["trouser-001","Signature Tailored Trousers"],["suit-001","Signature Tailored Suit"]
] as const;
type Rate = { country_code:string; product_id:string; shipping_minor:number; active:number };
const money = (minor:number) => new Intl.NumberFormat("en-US",{style:"currency",currency:"USD"}).format(minor/100);

export default function AdminShippingPage() {
  const [token,setToken] = useState("");
  const [rates,setRates] = useState<Rate[]>([]);
  const [country,setCountry] = useState("US");
  const [product,setProduct] = useState("blazer-001");
  const [amount,setAmount] = useState("");
  const [active,setActive] = useState(true);
  const [message,setMessage] = useState("");
  const [busy,setBusy] = useState(false);
  const [yoycolResult,setYoycolResult] = useState("");
  const [skuCode,setSkuCode] = useState("");
  const [catalogQuery,setCatalogQuery] = useState("suit jacket");
  const runYoycolLookup = async (action:string, extra:Record<string,string> = {}) => {
    setBusy(true); setYoycolResult("");
    try {
      const params = new URLSearchParams({action,...extra});
      const response = await fetch(`/api/admin/yoycol/lookup?${params.toString()}`,{headers:{"x-admin-review-token":token}});
      const data = await response.json();
      setYoycolResult(JSON.stringify(data,null,2));
      if(!response.ok) throw new Error(data.error || "Yoycol lookup failed.");
      setMessage(action === "product-variants" ? "Yoycol blazer variants loaded. Find the variant SKU in the result below." : "Yoycol shipping quotes loaded. Check the result below.");
    } catch(e) { setMessage(e instanceof Error ? e.message : "Yoycol lookup failed."); }
    finally { setBusy(false); }
  };
  const load = async () => {
    setBusy(true); setMessage("");
    try {
      const response = await fetch("/api/admin/shipping-rates",{headers:{"x-admin-review-token":token}});
      const data = await response.json();
      if(!response.ok) throw new Error(data.error || "Could not load rates.");
      setRates(data.rates || []);
      setMessage("Shipping rates loaded.");
    } catch(e) { setMessage(e instanceof Error ? e.message : "Could not load rates."); }
    finally { setBusy(false); }
  };
  const save = async () => {
    if(!/^\d+(\.\d{1,2})?$/.test(amount)) { setMessage("Enter a shipping amount in USD, such as 18.50."); return; }
    setBusy(true); setMessage("");
    try {
      const response = await fetch("/api/admin/shipping-rates",{method:"POST",headers:{"Content-Type":"application/json","x-admin-review-token":token},body:JSON.stringify({country_code:country,product_id:product,shipping_minor:Math.round(Number(amount)*100),active})});
      const data = await response.json();
      if(!response.ok) throw new Error(data.error || "Could not save rate.");
      setMessage("Verified shipping rate saved.");
      setAmount("");
      await load();
    } catch(e) { setMessage(e instanceof Error ? e.message : "Could not save rate."); }
    finally { setBusy(false); }
  };
  return <main className="min-h-screen bg-[#F3EFE7] text-[#22221F]"><StoreHeader/><section className="mx-auto max-w-5xl px-6 py-14">
    <p className="text-[9px] tracking-[0.25em] text-[#C4AD89]">MAISON ÉVRAND / ADMIN</p>
    <h1 className="mt-4 font-serif text-5xl">Shipping rates.</h1>
    <p className="mt-4 max-w-2xl text-sm leading-7 text-[#22221F]/70">Enter only supplier-confirmed shipping prices. Rates are per item and destination. No rates are prefilled, and checkout must not charge a customer when any required rate is missing.</p>
    <Link href="/admin/shipping-matrix" className="mt-5 inline-block border-b border-[#22221F] pb-2 text-[9px] tracking-[0.18em]">OPEN SIZE-SPECIFIC CHECKOUT SHIPPING MATRIX ↗</Link>
    <div className="mt-8 grid gap-4 border border-[#C4AD89] p-5 md:grid-cols-2">
      <label className="text-xs tracking-wider md:col-span-2">PRIVATE ADMIN REVIEW TOKEN<input type="password" value={token} onChange={e=>setToken(e.target.value)} className="mt-2 block w-full border border-[#C4AD89] bg-transparent p-3 text-sm tracking-normal"/></label>
      <button type="button" onClick={load} disabled={busy || !token} className="border border-[#22221F] px-4 py-3 text-xs disabled:opacity-50">LOAD SAVED RATES</button>
      <div/>
      <label className="text-xs tracking-wider">DESTINATION COUNTRY<select value={country} onChange={e=>setCountry(e.target.value)} className="mt-2 block w-full border border-[#C4AD89] bg-transparent p-3 text-sm tracking-normal">{countries.map(([code,name])=><option key={code} value={code}>{name}</option>)}</select></label>
      <label className="text-xs tracking-wider">PRODUCT<select value={product} onChange={e=>setProduct(e.target.value)} className="mt-2 block w-full border border-[#C4AD89] bg-transparent p-3 text-sm tracking-normal">{products.map(([id,name])=><option key={id} value={id}>{name}</option>)}</select></label>
      <label className="text-xs tracking-wider">SHIPPING PER ITEM (USD)<input inputMode="decimal" placeholder="e.g. 18.50" value={amount} onChange={e=>setAmount(e.target.value)} className="mt-2 block w-full border border-[#C4AD89] bg-transparent p-3 text-sm tracking-normal"/></label>
      <label className="flex items-center gap-3 text-xs tracking-wider"><input type="checkbox" checked={active} onChange={e=>setActive(e.target.checked)}/> ACTIVE FOR CHECKOUT</label>
      <button type="button" onClick={save} disabled={busy || !token} className="border border-[#22221F] bg-[#22221F] px-4 py-3 text-xs text-[#F3EFE7] disabled:opacity-50">{busy?"SAVING…":"SAVE VERIFIED RATE"}</button>
      {message && <p role="status" className="text-sm md:col-span-2">{message}</p>}
    </div>

    <div className="mt-10 border border-[#C4AD89] p-5">
      <p className="text-[9px] tracking-[0.25em] text-[#C4AD89]">YOYCOL / READ-ONLY LOOKUP</p>
      <h2 className="mt-2 font-serif text-2xl">Find the suit jacket SKU.</h2>
      <p className="mt-3 text-sm leading-6 text-[#22221F]/70">Search Yoycol's product catalog for the coordinated suit jacket. Then identify its product ID, load its variants, and retrieve the exact SKU shipping quote. These lookups are read-only and do not change saved rates or create orders.</p>
      <label className="mt-5 block text-xs tracking-wider">SEARCH YOYCOL CATALOG<input value={catalogQuery} onChange={e=>setCatalogQuery(e.target.value)} placeholder="e.g. suit jacket" className="mt-2 block w-full border border-[#C4AD89] bg-transparent p-3 text-sm tracking-normal"/></label>
      <button type="button" onClick={()=>runYoycolLookup("catalog-search",{query:catalogQuery.trim(),page:"1",size:"20"})} disabled={busy || !token || !catalogQuery.trim()} className="mt-3 border border-[#22221F] px-4 py-3 text-xs disabled:opacity-50">{busy?"SEARCHING…":"SEARCH SUIT JACKET PRODUCTS"}</button>
      <p className="mt-5 text-xs leading-5 text-[#22221F]/60">After the search, send me the product result. We will identify its product ID before loading variants.</p>
      <label className="mt-5 block text-xs tracking-wider">YOYCOL VARIANT SKU<input value={skuCode} onChange={e=>setSkuCode(e.target.value)} placeholder="Enter exact suit-jacket variant SKU" className="mt-2 block w-full border border-[#C4AD89] bg-transparent p-3 text-sm tracking-normal"/></label>
      <button type="button" onClick={()=>runYoycolLookup("sku-quotes",{sku_code:skuCode.trim()})} disabled={busy || !token || !skuCode.trim()} className="mt-3 border border-[#22221F] bg-[#22221F] px-4 py-3 text-xs text-[#F3EFE7] disabled:opacity-50">{busy?"CHECKING…":"GET YOYCOL SHIPPING QUOTES"}</button>
      {yoycolResult && <pre className="mt-5 max-h-[28rem] overflow-auto whitespace-pre-wrap break-words border border-[#C4AD89]/60 bg-white/50 p-4 text-xs leading-5">{yoycolResult}</pre>}
    </div>
    <div className="mt-10"><h2 className="font-serif text-2xl">Saved rates</h2><div className="mt-4 overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr className="border-b border-[#C4AD89]"><th className="py-3">Country</th><th>Product</th><th>Shipping / item</th><th>Status</th></tr></thead><tbody>{rates.map(rate=><tr key={rate.country_code+"-"+rate.product_id} className="border-b border-[#C4AD89]/60"><td className="py-3">{countries.find(c=>c[0]===rate.country_code)?.[1] || rate.country_code}</td><td>{products.find(p=>p[0]===rate.product_id)?.[1] || rate.product_id}</td><td>{money(rate.shipping_minor)}</td><td>{rate.active?"Active":"Inactive"}</td></tr>)}</tbody></table></div></div>
    <p className="mt-8 text-xs leading-6 text-[#716b61]">Taxes and import duties are not included. Do not activate rates until the supplier's current shipping quote has been checked for the destination and the actual product configuration.</p>
  </section></main>;
}
