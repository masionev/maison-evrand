"use client";

import Link from "next/link";
import { useState } from "react";
import StoreHeader from "@/components/StoreHeader";

const countries=[["US","United States"],["GB","United Kingdom"],["CH","Switzerland"],["NO","Norway"],["IS","Iceland"],["AT","Austria"],["BE","Belgium"],["BG","Bulgaria"],["HR","Croatia"],["CY","Cyprus"],["CZ","Czechia"],["DK","Denmark"],["EE","Estonia"],["FI","Finland"],["FR","France"],["DE","Germany"],["GR","Greece"],["HU","Hungary"],["IE","Ireland"],["IT","Italy"],["LV","Latvia"],["LT","Lithuania"],["LU","Luxembourg"],["MT","Malta"],["NL","Netherlands"],["PL","Poland"],["PT","Portugal"],["RO","Romania"],["SK","Slovakia"],["SI","Slovenia"],["ES","Spain"],["SE","Sweden"]] as const;
const products=[["blazer-001","European Blazer",["XS","S","M","L","XL","2XL","3XL","4XL","5XL"]],["trouser-001","Signature Tailored Trousers",["2XS","XS","S","M","L","XL","2XL","3XL","4XL"]],["suit-001","Signature Tailored Suit",["S","M","L","XL","2XL","3XL","4XL"]]] as const;
type Rate={country_code:string;product_id:string;size:string;first_item_minor:number;additional_item_minor:number;currency:string;verified:number;active:number;verification_note:string;verified_at:string|null};
const money=(n:number)=>new Intl.NumberFormat("en-US",{style:"currency",currency:"USD"}).format(n/100);

export default function ShippingMatrixPage(){
 const [token,setToken]=useState("");
 const [rates,setRates]=useState<Rate[]>([]);
 const [country,setCountry]=useState("US");
 const [product,setProduct]=useState("blazer-001");
 const [size,setSize]=useState("S");
 const [first,setFirst]=useState("");
 const [additional,setAdditional]=useState("");
 const [note,setNote]=useState("");
 const [confirmed,setConfirmed]=useState(false);
 const [active,setActive]=useState(true);
 const [message,setMessage]=useState("");
 const [busy,setBusy]=useState(false);
 const sizes=products.find(p=>p[0]===product)?.[2]||[];
 const headers={"x-admin-review-token":token};
 async function load(){
  if(!token.trim()){setMessage("Enter your private admin review token.");return;}
  setBusy(true);setMessage("");
  try{const r=await fetch("/api/admin/shipping-matrix",{headers,cache:"no-store"});const d=await r.json();if(!r.ok)throw new Error(d.error||"Could not load rates.");setRates(d.rates||[]);setMessage("Preview shipping matrix loaded.");}
  catch(e){setMessage(e instanceof Error?e.message:"Could not load rates.");}finally{setBusy(false);}
 }
 async function save(){
  if(!/^\d+(\.\d{1,2})?$/.test(first)||!/^\d+(\.\d{1,2})?$/.test(additional)){setMessage("Enter first and additional-item shipping in USD, e.g. 18.50 and 12.00.");return;}
  setBusy(true);setMessage("");
  try{
   const r=await fetch("/api/admin/shipping-matrix",{method:"POST",headers:{...headers,"Content-Type":"application/json"},body:JSON.stringify({country_code:country,product_id:product,size,first_item_minor:Math.round(Number(first)*100),additional_item_minor:Math.round(Number(additional)*100),verification_note:note,confirmed,active})});
   const d=await r.json();if(!r.ok)throw new Error(d.error||"Could not save shipping rate.");
   setMessage("Verified Preview rate saved for "+country+" / "+product+" / "+size+".");setFirst("");setAdditional("");setNote("");setConfirmed(false);await load();
  }catch(e){setMessage(e instanceof Error?e.message:"Could not save rate.");}finally{setBusy(false);}
 }
 return <main className="min-h-screen bg-[#F3EFE7] text-[#22221F]"><StoreHeader/><section className="mx-auto max-w-6xl px-6 py-14">
  <p className="text-[9px] tracking-[0.25em] text-[#A58B68]">MAISON ÉVRAND / PREVIEW OPERATIONS</p>
  <h1 className="mt-4 font-serif text-5xl">Verified delivery matrix.</h1>
  <p className="mt-4 max-w-3xl text-sm leading-7 text-[#22221F]/70">Immediate checkout requires a verified rate for each destination, product and size. For the Signature Tailored Suit, enter the combined jacket and trouser shipping cost. First-item and additional-item amounts are stored separately. Only USD amounts you have independently confirmed can be used by checkout.</p>
  <div className="mt-8 grid gap-5 border border-[#C4AD89] p-6 md:grid-cols-2">
   <label className="text-[10px] tracking-[0.15em] md:col-span-2">PRIVATE ADMIN REVIEW TOKEN<input type="password" autoComplete="off" value={token} onChange={e=>setToken(e.target.value)} className="mt-2 block w-full border-b border-[#C4AD89] bg-transparent py-3 text-sm tracking-normal outline-none"/></label>
   <button type="button" onClick={load} disabled={busy||!token} className="border border-[#22221F] px-5 py-3 text-[9px] tracking-[0.16em] disabled:opacity-50">{busy?"LOADING…":"LOAD SAVED PREVIEW RATES"}</button>
   <div/>
   <label className="text-[10px] tracking-[0.15em]">DESTINATION COUNTRY<select value={country} onChange={e=>setCountry(e.target.value)} className="mt-2 block w-full border-b border-[#C4AD89] bg-transparent py-3 text-sm tracking-normal">{countries.map(([c,n])=><option key={c} value={c}>{n}</option>)}</select></label>
   <label className="text-[10px] tracking-[0.15em]">PRODUCT<select value={product} onChange={e=>{setProduct(e.target.value);const p=products.find(x=>x[0]===e.target.value);setSize(p?.[2][0]||"S");}} className="mt-2 block w-full border-b border-[#C4AD89] bg-transparent py-3 text-sm tracking-normal">{products.map(([id,n])=><option key={id} value={id}>{n}</option>)}</select></label>
   <label className="text-[10px] tracking-[0.15em]">SIZE<select value={size} onChange={e=>setSize(e.target.value)} className="mt-2 block w-full border-b border-[#C4AD89] bg-transparent py-3 text-sm tracking-normal">{sizes.map(s=><option key={s} value={s}>{s}</option>)}</select></label>
   <label className="text-[10px] tracking-[0.15em]">FIRST ITEM SHIPPING (USD)<input inputMode="decimal" placeholder="e.g. 18.50" value={first} onChange={e=>setFirst(e.target.value)} className="mt-2 block w-full border-b border-[#C4AD89] bg-transparent py-3 text-sm tracking-normal"/></label>
   <label className="text-[10px] tracking-[0.15em]">EACH ADDITIONAL ITEM (USD)<input inputMode="decimal" placeholder="e.g. 12.00" value={additional} onChange={e=>setAdditional(e.target.value)} className="mt-2 block w-full border-b border-[#C4AD89] bg-transparent py-3 text-sm tracking-normal"/></label>
   <label className="text-[10px] tracking-[0.15em] md:col-span-2">SUPPLIER SOURCE / VERIFICATION NOTE<input value={note} onChange={e=>setNote(e.target.value)} placeholder="Supplier, quote reference, date checked, and currency confirmation" className="mt-2 block w-full border-b border-[#C4AD89] bg-transparent py-3 text-sm tracking-normal"/></label>
   <label className="flex items-start gap-3 text-xs leading-6 md:col-span-2"><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)} className="mt-1"/> I independently checked the current supplier quote, destination, size, first/additional-item charges and confirmed the amounts are USD.</label>
   <label className="flex items-center gap-3 text-xs"><input type="checkbox" checked={active} onChange={e=>setActive(e.target.checked)}/> Active for Preview checkout</label>
   <button type="button" onClick={save} disabled={busy||!token||!confirmed} className="bg-[#22221F] px-5 py-4 text-[9px] tracking-[0.16em] text-[#F3EFE7] disabled:opacity-40">{busy?"SAVING…":"SAVE VERIFIED RATE"}</button>
   {message&&<p role="status" className="text-sm leading-6 md:col-span-2">{message}</p>}
  </div>
  <div className="mt-12"><h2 className="font-serif text-3xl">Saved rate records</h2><div className="mt-5 overflow-x-auto"><table className="w-full min-w-[760px] text-left text-sm"><thead><tr className="border-b border-[#C4AD89] text-[9px] tracking-[0.12em]"><th className="py-3">Country</th><th>Product</th><th>Size</th><th>First item</th><th>Additional</th><th>Verified</th><th>Active</th></tr></thead><tbody>{rates.map(r=><tr key={r.country_code+r.product_id+r.size} className="border-b border-[#C4AD89]/60"><td className="py-3">{countries.find(c=>c[0]===r.country_code)?.[1]||r.country_code}</td><td>{products.find(p=>p[0]===r.product_id)?.[1]||r.product_id}</td><td>{r.size}</td><td>{money(r.first_item_minor)}</td><td>{money(r.additional_item_minor)}</td><td>{r.verified?"Yes":"No"}</td><td>{r.active?"Active":"Inactive"}</td></tr>)}</tbody></table></div></div>
  <p className="mt-8 text-xs leading-6 text-[#716b61]">No rates are preloaded. Existing Yoycol/PeaPrint quotes must not be copied into this matrix until the currency and exact shipping terms have been confirmed. Checkout remains unavailable for any missing rate. <Link href="/admin/shipping" className="underline underline-offset-4">Open legacy shipping tools</Link>.</p>
 </section></main>;
}
