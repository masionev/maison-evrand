"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { products } from "@/lib/store";
import StoreHeader from "@/components/StoreHeader";

type BagLine = { productId: string; size: string; colour: string; quantity: number };
const BAG_KEY = "maison-evrand-enquiry-bag";

export default function BagPage() {
  const [lines, setLines] = useState<BagLine[]>([]);
  const [country, setCountry] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  useEffect(() => {
    try { const saved = JSON.parse(localStorage.getItem(BAG_KEY) || "[]"); if (Array.isArray(saved)) setLines(saved); } catch { setLines([]); }
  }, []);
  const enriched = useMemo(() => lines.map(line => ({ ...line, product: products.find(p => p.id === line.productId) })).filter(line => line.product), [lines]);
  const save = (next: BagLine[]) => { setLines(next); localStorage.setItem(BAG_KEY, JSON.stringify(next)); window.dispatchEvent(new Event("maison-bag-updated")); };
  const remove = (index: number) => save(lines.filter((_, i) => i !== index));
  const emailBody = encodeURIComponent(
    `Hello Maison Évrand,\n\nI would like to enquire about the following items:\n\n${enriched.map(x => `- ${x.product!.name}; preferred size: ${x.size || "To discuss"}; colour preference: ${x.colour || "To discuss"}; quantity: ${x.quantity}`).join("\n")}\n\nDelivery country: ${country}\nMy email: ${customerEmail}\n\nPlease confirm supplier availability, exact specifications, complete price and delivery before I make payment.\n\nThank you.`
  );
  const mailto = `mailto:maison.evrand.support@gmail.com?subject=${encodeURIComponent("Maison Évrand — Shopping Bag Enquiry")}&body=${emailBody}`;
  return (
    <main className="min-h-screen bg-[#F3EFE7] text-[#22221F]">
      <StoreHeader />
      <section className="mx-auto max-w-5xl px-6 py-14 md:py-20">
        <p className="text-[9px] tracking-[0.25em] text-[#C4AD89]">YOUR SELECTION</p>
        <h1 className="mt-4 font-serif text-5xl md:text-6xl">Shopping Bag.</h1>
        {!enriched.length ? <div className="mt-12 border-y border-[#C4AD89] py-10"><p className="text-sm text-[#22221F]/70">Your bag is currently empty.</p><Link href="/#collection" className="mt-6 inline-block bg-[#22221F] px-6 py-4 text-[9px] tracking-[0.2em] text-[#F3EFE7]">EXPLORE THE COLLECTION</Link></div> :
          <div className="mt-10 grid gap-10 md:grid-cols-[1fr_320px]">
            <div className="space-y-6">{enriched.map((line, index) => <div key={`${line.productId}-${index}`} className="flex gap-5 border-b border-[#C4AD89] pb-6"><img src={line.product!.image} alt={line.product!.name} className="h-36 w-28 object-cover"/><div className="flex-1"><p className="text-[9px] tracking-[0.15em] text-[#C4AD89]">{line.product!.category}</p><h2 className="mt-2 font-serif text-2xl">{line.product!.name}</h2><p className="mt-2 text-xs text-[#22221F]/70">Preferred size: {line.size || "To discuss"} · Colour: {line.colour || "To discuss"} · Qty: {line.quantity}</p><button onClick={() => remove(index)} className="mt-4 text-[9px] tracking-[0.15em] underline underline-offset-4">REMOVE</button></div></div>)}</div>
            <aside className="h-fit border border-[#C4AD89] p-6"><h2 className="font-serif text-2xl">Enquiry details</h2><label className="mt-6 block text-[9px] tracking-[0.14em]" htmlFor="country">DELIVERY COUNTRY</label><input id="country" value={country} onChange={e => setCountry(e.target.value)} placeholder="e.g. United States" className="mt-2 w-full border-b border-[#C4AD89] bg-transparent py-3 text-sm outline-none"/><label className="mt-5 block text-[9px] tracking-[0.14em]" htmlFor="email">YOUR EMAIL</label><input id="email" type="email" value={customerEmail} onChange={e => setCustomerEmail(e.target.value)} placeholder="you@example.com" className="mt-2 w-full border-b border-[#C4AD89] bg-transparent py-3 text-sm outline-none"/><p className="mt-5 text-xs leading-6 text-[#22221F]/65">This sends an enquiry only. We will confirm supplier stock, exact product details, full price and delivery before requesting payment.</p><a href={mailto} className={`mt-6 block bg-[#22221F] px-5 py-4 text-center text-[9px] tracking-[0.18em] text-[#F3EFE7] ${!country.trim() || !customerEmail.includes("@") ? "pointer-events-none opacity-40" : ""}`}>SEND ENQUIRY ↗</a><button onClick={() => save([])} className="mt-4 w-full text-[9px] tracking-[0.15em] underline underline-offset-4">CLEAR BAG</button></aside>
          </div>}
      </section>
    </main>
  );
}
