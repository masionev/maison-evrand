"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { products, CartLine } from "@/lib/store";
import CurrencyPrice from "@/components/CurrencyPrice";
import StoreHeader from "@/components/StoreHeader";

const BAG_KEY = "maison-evrand-enquiry-bag";
const COLOURS = ["Black", "Midnight Navy", "Charcoal"];

function normaliseBag(value: unknown): CartLine[] {
  if (!Array.isArray(value)) return [];
  const merged = new Map<string, CartLine>();
  for (const raw of value) {
    if (!raw || typeof raw !== "object") continue;
    const line = raw as Partial<CartLine>;
    const product = products.find(item => item.id === line.productId);
    if (!product || typeof line.size !== "string" || !product.sizes.includes(line.size) ||
        typeof line.colour !== "string" || !COLOURS.includes(line.colour)) continue;
    const quantity = Number(line.quantity);
    if (!Number.isInteger(quantity) || quantity < 1) continue;
    const key = [product.id, line.size, line.colour].join("|");
    const previous = merged.get(key);
    merged.set(key, { productId: product.id, size: line.size, colour: line.colour, quantity: Math.min(10, (previous?.quantity || 0) + quantity) });
  }
  return Array.from(merged.values());
}

export default function BagPage() {
  const [lines, setLines] = useState<CartLine[]>([]);
  const [ready, setReady] = useState(false);
  const [storageError, setStorageError] = useState("");

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(BAG_KEY) || "[]");
      const clean = normaliseBag(saved);
      setLines(clean);
      if (JSON.stringify(saved) !== JSON.stringify(clean)) localStorage.setItem(BAG_KEY, JSON.stringify(clean));
    } catch {
      setLines([]);
      setStorageError("Your browser could not read the saved bag. Please refresh or try another browser.");
    }
    setReady(true);
  }, []);

  const enriched = useMemo(
    () => lines.map(line => ({ ...line, product: products.find(p => p.id === line.productId) })).filter(line => line.product),
    [lines]
  );
  const subtotal = enriched.reduce((sum, line) => sum + (line.product?.price || 0) * line.quantity, 0);

  const save = (next: CartLine[]) => {
    const clean = normaliseBag(next);
    try {
      localStorage.setItem(BAG_KEY, JSON.stringify(clean));
      setLines(clean);
      setStorageError("");
      window.dispatchEvent(new Event("maison-bag-updated"));
    } catch {
      setStorageError("We could not save your bag in this browser. Please enable site storage and try again.");
    }
  };

  const changeQuantity = (line: CartLine, quantity: number) => {
    save(lines.map(item => item.productId === line.productId && item.size === line.size && item.colour === line.colour
      ? { ...item, quantity: Math.max(1, Math.min(10, quantity)) }
      : item));
  };
  const removeLine = (line: CartLine) => save(lines.filter(item =>
    !(item.productId === line.productId && item.size === line.size && item.colour === line.colour)
  ));

  return (
    <main className="min-h-screen bg-[#F3EFE7] text-[#22221F]">
      <StoreHeader />
      <section className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14 md:py-20">
        <p className="text-[9px] tracking-[0.25em] text-[#C4AD89]">YOUR SELECTION</p>
        <h1 className="mt-4 font-serif text-5xl md:text-6xl">Shopping Bag.</h1>
        {storageError && <p role="alert" className="mt-6 border border-red-800/30 bg-red-50/60 p-4 text-sm text-red-900">{storageError}</p>}
        {!ready ? <p className="mt-12 text-sm">Loading your selection…</p> : !enriched.length ? (
          <div className="mt-12 border-y border-[#C4AD89] py-10">
            <p className="text-sm text-[#22221F]/70">Your shopping bag is currently empty.</p>
            <Link href="/#collection" className="mt-6 inline-block bg-[#22221F] px-6 py-4 text-[9px] tracking-[0.2em] text-[#F3EFE7]">EXPLORE THE COLLECTION</Link>
          </div>
        ) : (
          <div className="mt-8 grid min-w-0 gap-8 sm:mt-10 sm:gap-10 md:grid-cols-[minmax(0,1fr)_340px]">
            <div className="space-y-6">
              {enriched.map(line => (
                <article key={`${line.productId}-${line.size}-${line.colour}`} className="flex flex-col gap-4 border-b border-[#C4AD89] pb-6 sm:flex-row sm:gap-5">
                  <img src={line.product!.colourImages[line.colour as "Black" | "Midnight Navy" | "Charcoal"] || line.product!.image} alt={`${line.product!.name} in ${line.colour}`} onError={(event) => { event.currentTarget.onerror = null; event.currentTarget.src = line.product!.image; }} className="h-40 w-32 shrink-0 object-cover sm:h-36 sm:w-28" />
                  <div className="flex min-w-0 flex-1 flex-col justify-between">
                    <div>
                      <p className="text-[9px] tracking-[0.15em] text-[#C4AD89]">{line.product!.category}</p>
                      <h2 className="mt-2 font-serif text-2xl">{line.product!.name}</h2>
                      <p className="mt-2 text-sm text-[#22221F]/80"><span className="font-medium">Selected size:</span> {line.size} <span className="mx-1 text-[#C4AD89]">·</span> <span className="font-medium">Colour:</span> {line.colour}</p>
                      <p className="mt-1 text-sm tabular-nums"><CurrencyPrice amount={line.product!.price} /> each</p>
                    </div>
                    <div className="mt-4 flex flex-wrap items-center gap-3 text-sm">
                      <button type="button" aria-label={`Decrease quantity of ${line.product!.name}`} disabled={line.quantity <= 1} onClick={() => changeQuantity(line, line.quantity - 1)} className="min-h-11 min-w-11 touch-manipulation border border-[#C4AD89] px-3 py-2 text-base disabled:opacity-40">−</button>
                      <span aria-live="polite" className="min-w-5 text-center tabular-nums">{line.quantity}</span>
                      <button type="button" aria-label={`Increase quantity of ${line.product!.name}`} disabled={line.quantity >= 10} onClick={() => changeQuantity(line, line.quantity + 1)} className="border border-[#C4AD89] px-3 py-2 disabled:opacity-40">+</button>
                      <span className="ml-auto tabular-nums font-medium"><CurrencyPrice amount={line.product!.price * line.quantity} /></span>
                      <button type="button" onClick={() => removeLine(line)} className="w-full text-left underline underline-offset-4 sm:ml-3 sm:w-auto">REMOVE</button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
            <aside className="h-fit min-w-0 border border-[#C4AD89] p-4 sm:p-6">
              <h2 className="font-serif text-2xl">Order summary</h2>
              <div className="mt-6 grid grid-cols-[minmax(0,1fr)_9rem] items-start gap-3 text-sm"><span>Items ({enriched.reduce((sum, line) => sum + line.quantity, 0)})</span><span className="whitespace-nowrap text-right font-sans text-sm font-semibold tabular-nums"><CurrencyPrice amount={subtotal} /></span></div>
              <div className="mt-4 grid grid-cols-[minmax(0,1fr)_9rem] items-start gap-3 border-t border-[#C4AD89]/60 pt-4 font-serif text-xl"><span>Items subtotal (excl. tax)</span><span className="whitespace-nowrap text-right font-sans text-sm font-semibold tabular-nums"><CurrencyPrice amount={subtotal} /></span></div>
              <div className="mt-4 grid grid-cols-[minmax(0,1fr)_9rem] items-start gap-3 text-sm"><span>Shipping</span><span className="text-right">To be confirmed</span></div>
              <div className="mt-2 grid grid-cols-[minmax(0,1fr)_9rem] items-start gap-3 text-sm"><span>Taxes & duties</span><span className="text-right">Excluded; if applicable</span></div>
              <p className="mt-4 text-xs leading-6 text-[#22221F]/65">All displayed local amounts are approximate conversions from our fixed USD prices. Your current amount is the product subtotal only. We will confirm shipping and any applicable taxes or duties for your destination before requesting payment. No extra amount is added until verified.</p>
              <Link href="/checkout" className="mt-7 block bg-[#22221F] px-5 py-4 text-center text-[9px] tracking-[0.18em] text-[#F3EFE7] transition hover:bg-[#C4AD89] hover:text-[#22221F]">CONTINUE TO ORDER ENQUIRY</Link>
              <button type="button" onClick={() => save([])} className="mt-4 w-full text-[9px] tracking-[0.15em] underline underline-offset-4">CLEAR BAG</button>
              <Link href="/#collection" className="mt-5 block text-center text-[9px] tracking-[0.15em] underline underline-offset-4">CONTINUE SHOPPING</Link>
            </aside>
          </div>
        )}
      </section>
    </main>
  );
}
