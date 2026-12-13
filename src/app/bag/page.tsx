"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { products, money, CartLine } from "@/lib/store";
import StoreHeader from "@/components/StoreHeader";

const BAG_KEY = "maison-evrand-enquiry-bag";

export default function BagPage() {
  const [lines, setLines] = useState<CartLine[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(BAG_KEY) || "[]");
      if (Array.isArray(saved)) setLines(saved);
    } catch { setLines([]); }
    setReady(true);
  }, []);

  const enriched = useMemo(
    () => lines.map(line => ({ ...line, product: products.find(p => p.id === line.productId) }))
      .filter(line => line.product),
    [lines]
  );
  const subtotal = enriched.reduce((sum, line) => sum + (line.product?.price || 0) * line.quantity, 0);
  const save = (next: CartLine[]) => {
    setLines(next);
    localStorage.setItem(BAG_KEY, JSON.stringify(next));
    window.dispatchEvent(new Event("maison-bag-updated"));
  };

  return (
    <main className="min-h-screen bg-[#F3EFE7] text-[#22221F]">
      <StoreHeader />
      <section className="mx-auto max-w-6xl px-6 py-14 md:py-20">
        <p className="text-[9px] tracking-[0.25em] text-[#C4AD89]">YOUR SELECTION</p>
        <h1 className="mt-4 font-serif text-5xl md:text-6xl">Shopping Bag.</h1>
        {!ready ? <p className="mt-12 text-sm">Loading your selection…</p> : !enriched.length ? (
          <div className="mt-12 border-y border-[#C4AD89] py-10">
            <p className="text-sm text-[#22221F]/70">Your shopping bag is currently empty.</p>
            <Link href="/#collection" className="mt-6 inline-block bg-[#22221F] px-6 py-4 text-[9px] tracking-[0.2em] text-[#F3EFE7]">EXPLORE THE COLLECTION</Link>
          </div>
        ) : (
          <div className="mt-10 grid gap-10 md:grid-cols-[1fr_340px]">
            <div className="space-y-6">
              {enriched.map((line, index) => (
                <article key={`${line.productId}-${line.size}-${line.colour}-${index}`} className="flex gap-5 border-b border-[#C4AD89] pb-6">
                  <img src={line.product!.image} alt={line.product!.name} className="h-36 w-28 object-cover" />
                  <div className="flex min-w-0 flex-1 flex-col justify-between">
                    <div>
                      <p className="text-[9px] tracking-[0.15em] text-[#C4AD89]">{line.product!.category}</p>
                      <h2 className="mt-2 font-serif text-2xl">{line.product!.name}</h2>
                      <p className="mt-2 text-xs text-[#22221F]/70">Size: {line.size || "Not selected"} · Colour: {line.colour} · {money(line.product!.price)}</p>
                    </div>
                    <div className="mt-4 flex items-center gap-3 text-xs">
                      <button type="button" aria-label="Decrease quantity" onClick={() => save(lines.map((item, i) => i === index ? { ...item, quantity: Math.max(1, item.quantity - 1) } : item))} className="border border-[#C4AD89] px-3 py-1">−</button>
                      <span>{line.quantity}</span>
                      <button type="button" aria-label="Increase quantity" onClick={() => save(lines.map((item, i) => i === index ? { ...item, quantity: Math.min(10, item.quantity + 1) } : item))} className="border border-[#C4AD89] px-3 py-1">+</button>
                      <button type="button" onClick={() => save(lines.filter((_, i) => i !== index))} className="ml-3 underline underline-offset-4">REMOVE</button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
            <aside className="h-fit border border-[#C4AD89] p-6">
              <h2 className="font-serif text-2xl">Order summary</h2>
              <div className="mt-6 flex justify-between text-sm"><span>Subtotal</span><span className="tabular-nums">{money(subtotal)}</span></div>
              <p className="mt-4 text-xs leading-6 text-[#22221F]/65">All prices are displayed in USD. Delivery availability and any destination charges will be confirmed in accordance with the checkout details and applicable requirements.</p>
              <Link href="/checkout" className="mt-7 block bg-[#22221F] px-5 py-4 text-center text-[9px] tracking-[0.18em] text-[#F3EFE7] transition hover:bg-[#C4AD89] hover:text-[#22221F]">PROCEED TO SECURE CHECKOUT</Link>
              <button type="button" onClick={() => save([])} className="mt-4 w-full text-[9px] tracking-[0.15em] underline underline-offset-4">CLEAR BAG</button>
              <Link href="/#collection" className="mt-5 block text-center text-[9px] tracking-[0.15em] underline underline-offset-4">CONTINUE SHOPPING</Link>
            </aside>
          </div>
        )}
      </section>
    </main>
  );
}
