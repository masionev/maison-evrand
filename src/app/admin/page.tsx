"use client";

import Link from "next/link";
import { useState } from "react";
import StoreHeader from "@/components/StoreHeader";

export default function AdminHomePage() {
  const [token, setToken] = useState("");

  return (
    <main className="min-h-screen bg-[#171715] text-[#F3EFE7]">
      <StoreHeader />
      <section className="mx-auto max-w-5xl px-6 py-16 md:px-10">
        <p className="text-xs tracking-[0.3em] text-[#C7B99B]">MAISON ÉVRAND / PRIVATE</p>
        <h1 className="mt-4 font-serif text-4xl md:text-5xl">Administration</h1>
        <p className="mt-4 max-w-2xl text-sm leading-7 text-[#F3EFE7]/70">
          Private supplier and shipping tools. Preview tools only; no customer orders or payments are created here.
        </p>
        <div className="mt-10 grid gap-4 md:grid-cols-2">
          <Link href="/admin/yoycol" className="rounded-xl border border-[#8D8068]/50 p-6 transition hover:border-[#C7B99B]">
            <h2 className="font-serif text-2xl">Yoycol lookup</h2>
            <p className="mt-2 text-sm text-[#F3EFE7]/65">Read product variants and supplier shipping quotes.</p>
            <span className="mt-6 inline-block text-xs tracking-widest text-[#C7B99B]">OPEN TOOL →</span>
          </Link>
          <Link href="/admin/shipping-matrix" className="rounded-xl border border-[#8D8068]/50 p-6 transition hover:border-[#C7B99B]">
            <h2 className="font-serif text-2xl">Shipping matrix</h2>
            <p className="mt-2 text-sm text-[#F3EFE7]/65">Review manually verified destination shipping rates.</p>
            <span className="mt-6 inline-block text-xs tracking-widest text-[#C7B99B]">OPEN TOOL →</span>
          </Link>
        </div>
        <p className="mt-10 text-xs text-[#F3EFE7]/45">Use your private admin review token only in the tool fields. Never share it in chat.</p>
      </section>
    </main>
  );
}
