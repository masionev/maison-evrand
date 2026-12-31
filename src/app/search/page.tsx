"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { products } from "@/lib/store";
import { useCurrency } from "@/components/CurrencyProvider";
import StoreHeader from "@/components/StoreHeader";

export default function SearchPage() {
  const { formatPrice } = useCurrency();
  const [query, setQuery] = useState("");
  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? products.filter(p => [p.name, p.category, p.description].join(" ").toLowerCase().includes(q)) : products;
  }, [query]);
  return (
    <main className="min-h-screen bg-[#F3EFE7] text-[#22221F]">
      <StoreHeader />
      <section className="mx-auto max-w-6xl px-6 py-14 md:py-20">
        <p className="text-[9px] tracking-[0.25em] text-[#C4AD89]">THE MAISON ÉVRAND COLLECTION</p>
        <h1 className="mt-4 font-serif text-5xl md:text-6xl">Search the collection.</h1>
        <label htmlFor="product-search" className="sr-only">Search products</label>
        <input id="product-search" autoFocus value={query} onChange={e => setQuery(e.target.value)} placeholder="Search suits, blazers or trousers" className="mt-10 w-full border-b border-[#C4AD89] bg-transparent px-1 py-4 text-base outline-none placeholder:text-[#22221F]/45 focus:border-[#22221F]" />
        <p className="mt-6 text-[9px] tracking-[0.16em] text-[#22221F]/60">{results.length} COLLECTION {results.length === 1 ? "RESULT" : "RESULTS"}</p>
        {results.length ? <div className="mt-8 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">{results.map(p => <Link key={p.id} href={`/products/${p.slug}`} className="group"><img src={p.image} alt={p.name} className="aspect-[4/5] w-full object-cover transition-transform duration-500 group-hover:scale-[1.02]"/><p className="mt-4 text-[9px] tracking-[0.18em] text-[#C4AD89]">{p.category}</p><h2 className="mt-2 font-serif text-2xl">{p.name}</h2><p className="mt-2 text-sm tracking-[0.08em] lining-nums tabular-nums">{formatPrice(p.price)}</p></Link>)}</div> : <p className="mt-10 text-sm text-[#22221F]/65">No matching pieces. Try another search.</p>}
      </section>
    </main>
  );
}
