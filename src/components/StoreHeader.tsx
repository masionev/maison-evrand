"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

const BAG_KEY = "maison-evrand-enquiry-bag";

export default function StoreHeader() {
  const [count, setCount] = useState(0);
  useEffect(() => {
    const refresh = () => {
      try {
        const lines = JSON.parse(localStorage.getItem(BAG_KEY) || "[]");
        setCount(Array.isArray(lines) ? lines.reduce((sum: number, line: { quantity?: number }) => sum + (Number(line.quantity) || 0), 0) : 0);
      } catch { setCount(0); }
    };
    refresh();
    window.addEventListener("storage", refresh);
    window.addEventListener("maison-bag-updated", refresh);
    return () => {
      window.removeEventListener("storage", refresh);
      window.removeEventListener("maison-bag-updated", refresh);
    };
  }, []);

  return (
    <header className="relative z-30 border-b border-[#C4AD89]/50 bg-[#22221F] text-[#F3EFE7]">
      <div className="mx-auto flex max-w-[1600px] items-center justify-between gap-4 px-5 py-4 md:px-12">
        <Link href="/" className="whitespace-nowrap font-serif text-sm tracking-[0.14em] sm:text-base md:text-xl md:tracking-[0.18em]">MAISON ÉVRAND</Link>
        <nav aria-label="Main navigation" className="hidden items-center gap-7 text-[9px] tracking-[0.18em] lg:flex">
          <Link href="/#collection" className="hover:text-[#C4AD89]">COLLECTION</Link>
          <Link href="/#house" className="hover:text-[#C4AD89]">THE HOUSE</Link>
          <Link href="/#standard" className="hover:text-[#C4AD89]">OUR STANDARD</Link>
          <a href="mailto:maison.evrand.support@gmail.com" className="hover:text-[#C4AD89]">CONTACT</a>
        </nav>
        <div className="flex items-center gap-4">
          <Link href="/search" aria-label="Search products" title="Search" className="flex h-10 w-10 items-center justify-center hover:text-[#C4AD89]">
            <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 5 5"/></svg>
          </Link>
          <Link href="/bag" aria-label={`Shopping bag, ${count} items`} title="Shopping Bag" className="relative flex h-10 w-10 items-center justify-center hover:text-[#C4AD89]">
            <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="M5 8h14l1 13H4L5 8Z"/><path d="M9 9V6a3 3 0 0 1 6 0v3"/></svg>
            <span className="absolute -right-1 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#C4AD89] px-1 text-[9px] text-[#22221F]">{count}</span>
          </Link>
          <details className="relative lg:hidden">
            <summary aria-label="Open navigation menu" className="flex h-10 cursor-pointer list-none items-center border border-[#F3EFE7]/50 px-3 text-[9px] tracking-[0.16em] [&::-webkit-details-marker]:hidden">MENU</summary>
            <nav className="absolute right-0 top-[calc(100%+12px)] w-60 border border-[#C4AD89] bg-[#22221F] p-3 shadow-xl">
              <Link href="/#collection" className="block border-b border-[#F3EFE7]/15 px-3 py-4 text-[10px] tracking-[0.16em]">COLLECTION</Link>
              <Link href="/#house" className="block border-b border-[#F3EFE7]/15 px-3 py-4 text-[10px] tracking-[0.16em]">THE HOUSE</Link>
              <Link href="/#standard" className="block border-b border-[#F3EFE7]/15 px-3 py-4 text-[10px] tracking-[0.16em]">OUR STANDARD</Link>
              <a href="mailto:maison.evrand.support@gmail.com" className="block px-3 py-4 text-[10px] tracking-[0.16em] text-[#C4AD89]">CONTACT</a>
            </nav>
          </details>
        </div>
      </div>
    </header>
  );
}
