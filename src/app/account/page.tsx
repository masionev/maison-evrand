"use client";

import Link from "next/link";
import { useState } from "react";
import StoreHeader from "@/components/StoreHeader";

export default function AccountPage() {
  const [notice, setNotice] = useState("");
  return (
    <main className="min-h-screen bg-[#F3EFE7] text-[#22221F]">
      <StoreHeader />
      <section className="mx-auto flex min-h-[70vh] max-w-xl flex-col justify-center px-6 py-20 text-center">
        <p className="text-[9px] tracking-[0.28em] text-[#C4AD89]">MAISON ÉVRAND / YOUR ACCOUNT</p>
        <h1 className="mt-5 font-serif text-5xl md:text-6xl">Welcome back.</h1>
        <p className="mx-auto mt-6 max-w-md text-sm leading-7 text-[#22221F]/70">A considered space for your details and future orders. You can browse the collection and send enquiries without creating an account.</p>
        <div className="mt-10 border-y border-[#C4AD89] py-7">
          <p className="text-[9px] tracking-[0.2em]">SIGN-IN OPTIONS</p>
          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            <button type="button" onClick={() => setNotice("Google sign-in is not connected yet. It will become available after secure Google authentication is configured.")} className="flex min-h-12 items-center justify-center gap-3 border border-[#22221F]/35 px-4 py-4 text-xs transition-colors hover:border-[#C4AD89] hover:bg-[#C4AD89]/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C4AD89]"><span className="font-semibold text-base">G</span> Continue with Google</button>
            <button type="button" onClick={() => setNotice("Apple sign-in is not connected yet. It will become available after Apple authentication is configured.")} className="flex min-h-12 items-center justify-center gap-3 border border-[#22221F]/35 px-4 py-4 text-xs transition-colors hover:border-[#C4AD89] hover:bg-[#C4AD89]/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C4AD89]"><svg viewBox="0 0 24 24" width="17" height="17" fill="currentColor" aria-hidden="true"><path d="M16.7 12.8c0-2.2 1.8-3.2 1.9-3.3-1-1.5-2.6-1.7-3.2-1.7-1.4-.1-2.7.8-3.4.8-.7 0-1.8-.8-3-.8-1.6 0-3.1.9-3.9 2.3-1.7 2.9-.4 7.2 1.2 9.5.8 1.1 1.7 2.3 2.9 2.2 1.2 0 1.6-.7 3-.7s1.8.7 3 .7c1.2 0 2-1.1 2.8-2.2.9-1.3 1.3-2.5 1.3-2.6-.1 0-2.6-1-2.6-4.2ZM14.5 6.4c.6-.8 1-1.9.9-3-1 .1-2.2.7-2.9 1.5-.6.7-1.1 1.8-1 2.9 1.1.1 2.3-.6 3-1.4Z"/></svg> Continue with Apple</button>
          </div>
          <p role="status" aria-live="polite" className="mt-4 min-h-10 text-xs leading-6 text-[#22221F]/70">{notice || "Choose a sign-in option to check its availability."}</p>
        </div>
        <Link href="/#collection" className="mx-auto mt-8 inline-flex bg-[#22221F] px-7 py-4 text-[9px] tracking-[0.2em] text-[#F3EFE7] transition-colors hover:bg-[#C4AD89] hover:text-[#22221F]">CONTINUE EXPLORING</Link>
      </section>
    </main>
  );
}
