"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

const BAG_KEY = "maison-evrand-enquiry-bag";

function Icon({ name }: { name: "search" | "user" | "bag" | "menu" }) {
  if (name === "search") return <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.45" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 5 5"/></svg>;
  if (name === "user") return <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.45" aria-hidden="true"><circle cx="12" cy="8" r="3.5"/><path d="M4.8 20a7.2 7.2 0 0 1 14.4 0"/></svg>;
  if (name === "bag") return <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.45" aria-hidden="true"><path d="M5 8h14l1 13H4L5 8Z"/><path d="M9 9V6a3 3 0 0 1 6 0v3"/></svg>;
  return <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>;
}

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
    <header className="relative z-40 bg-[#22221F] text-[#F3EFE7]">
      <div className="mx-auto flex min-h-[76px] max-w-[1600px] items-center justify-between gap-4 px-5 md:min-h-[88px] md:px-12">
        <Link href="/" aria-label="Maison Évrand home" className="whitespace-nowrap font-serif text-[15px] tracking-[0.16em] sm:text-base md:text-[19px] md:tracking-[0.2em]">MAISON ÉVRAND</Link>
        <nav aria-label="Main navigation" className="hidden items-center gap-8 lg:flex">
          <Link href="/#collection" className="text-[9px] tracking-[0.19em] transition-colors hover:text-[#C4AD89]">COLLECTION</Link>
          <Link href="/track-order" className="text-[9px] tracking-[0.19em] transition-colors hover:text-[#C4AD89]">TRACK ORDER</Link>
          <Link href="/#house" className="text-[9px] tracking-[0.19em] transition-colors hover:text-[#C4AD89]">THE HOUSE</Link>
          <Link href="/#standard" className="text-[9px] tracking-[0.19em] transition-colors hover:text-[#C4AD89]">OUR STANDARD</Link>
          <a href="mailto:maison.evrand.support@gmail.com" className="text-[9px] tracking-[0.19em] transition-colors hover:text-[#C4AD89]">CONTACT</a>
        </nav>
        <div className="flex items-center gap-1 sm:gap-3">
          <Link href="/search" aria-label="Search the collection" title="Search" className="flex h-10 w-10 items-center justify-center transition-colors hover:text-[#C4AD89]"><Icon name="search"/></Link>
          <Link href="/account" aria-label="Customer account" title="My account" className="flex h-10 w-10 items-center justify-center transition-colors hover:text-[#C4AD89]"><Icon name="user"/></Link>
          <Link href="/bag" aria-label={`Shopping bag, ${count} items`} title="Shopping bag" className="relative flex h-10 w-10 items-center justify-center transition-colors hover:text-[#C4AD89]"><Icon name="bag"/><span className="absolute right-0.5 top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#C4AD89] px-1 text-[9px] font-medium text-[#22221F]">{count}</span></Link>
          <details className="relative ml-1 lg:hidden">
            <summary aria-label="Open navigation menu" className="flex h-10 w-10 cursor-pointer list-none items-center justify-center transition-colors hover:text-[#C4AD89] [&::-webkit-details-marker]:hidden"><Icon name="menu"/></summary>
            <nav aria-label="Mobile navigation" className="absolute right-0 top-[calc(100%+14px)] w-64 border border-[#C4AD89]/60 bg-[#22221F] p-3 shadow-2xl">
              <Link href="/#collection" className="block border-b border-[#F3EFE7]/10 px-4 py-4 text-[10px] tracking-[0.17em] hover:text-[#C4AD89]">COLLECTION</Link>
              <Link href="/track-order" className="block border-b border-[#F3EFE7]/10 px-4 py-4 text-[10px] tracking-[0.17em] hover:text-[#C4AD89]">TRACK ORDER</Link>
              <Link href="/#house" className="block border-b border-[#F3EFE7]/10 px-4 py-4 text-[10px] tracking-[0.17em] hover:text-[#C4AD89]">THE HOUSE</Link>
              <Link href="/#standard" className="block border-b border-[#F3EFE7]/10 px-4 py-4 text-[10px] tracking-[0.17em] hover:text-[#C4AD89]">OUR STANDARD</Link>
              <Link href="/account" className="block border-b border-[#F3EFE7]/10 px-4 py-4 text-[10px] tracking-[0.17em] hover:text-[#C4AD89]">MY ACCOUNT</Link>
              <a href="mailto:maison.evrand.support@gmail.com" className="block px-4 py-4 text-[10px] tracking-[0.17em] text-[#C4AD89]">CONTACT</a>
            </nav>
          </details>
        </div>
      </div>
    </header>
  );
}
