"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import StoreHeader from "@/components/StoreHeader";

type FormState = "idle" | "sending" | "success" | "error";

export default function AccountPage() {
  const [state, setState] = useState<FormState>("idle");
  const [message, setMessage] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setState("sending");
    setMessage("");
    const form = event.currentTarget;
    const data = new FormData(form);
    const payload = {
      fullName: String(data.get("fullName") || "").trim(),
      email: String(data.get("email") || "").trim(),
      phone: String(data.get("phone") || "").trim(),
      updates: data.get("updates") === "on",
      website: String(data.get("website") || ""),
    };

    try {
      const response = await fetch("/api/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "We couldn't submit your details. Please try again.");
      form.reset();
      setState("success");
      setMessage("Thank you. Your registration details have been sent to our customer-care team.");
    } catch (error) {
      setState("error");
      setMessage(error instanceof Error ? error.message : "Something went wrong. Please try again.");
    }
  }

  return (
    <main className="min-h-screen bg-[#F3EFE7] text-[#22221F]">
      <StoreHeader />
      <section className="mx-auto grid min-h-[75vh] max-w-6xl items-center gap-12 px-6 py-16 md:grid-cols-[0.9fr_1.1fr] md:px-10">
        <div>
          <p className="text-[9px] tracking-[0.28em] text-[#9A805E]">MAISON ÉVRAND / CUSTOMER DETAILS</p>
          <h1 className="mt-5 font-serif text-5xl leading-tight md:text-6xl">A more personal experience.</h1>
          <p className="mt-6 max-w-md text-sm leading-7 text-[#22221F]/70">Leave your details to hear from Maison Évrand about your enquiries, collection news and the considered details of our store.</p>
          <p className="mt-8 text-xs leading-6 text-[#22221F]/60">This is a contact registration form, not a login account. No password is requested or stored, and submitting it does not place an order.</p>
          <Link href="/#collection" className="mt-8 inline-flex border-b border-[#C4AD89] pb-2 text-[9px] tracking-[0.2em]">EXPLORE THE COLLECTION</Link>
        </div>

        <form onSubmit={handleSubmit} className="border border-[#C4AD89] bg-[#F3EFE7] p-6 md:p-10">
          <p className="text-[9px] tracking-[0.24em] text-[#9A805E]">JOIN MAISON ÉVRAND</p>
          <h2 className="mt-3 font-serif text-3xl">Your details</h2>
          <div className="mt-8 grid gap-5">
            <label className="grid gap-2 text-[10px] tracking-[0.12em]">FULL NAME
              <input name="fullName" autoComplete="name" required maxLength={100} className="min-h-12 border border-[#22221F]/25 bg-transparent px-4 text-sm tracking-normal outline-none focus:border-[#C4AD89]" placeholder="Your full name" />
            </label>
            <label className="grid gap-2 text-[10px] tracking-[0.12em]">EMAIL ADDRESS
              <input name="email" type="email" autoComplete="email" required maxLength={254} className="min-h-12 border border-[#22221F]/25 bg-transparent px-4 text-sm tracking-normal outline-none focus:border-[#C4AD89]" placeholder="you@example.com" />
            </label>
            <label className="grid gap-2 text-[10px] tracking-[0.12em]">PHONE NUMBER
              <input name="phone" type="tel" autoComplete="tel" required maxLength={30} className="min-h-12 border border-[#22221F]/25 bg-transparent px-4 text-sm tracking-normal outline-none focus:border-[#C4AD89]" placeholder="+91 00000 00000" />
            </label>
            <label className="flex items-start gap-3 text-xs leading-5 text-[#22221F]/70">
              <input name="updates" type="checkbox" className="mt-1 accent-[#22221F]" />
              I would like to receive optional collection news and store updates from Maison Évrand.
            </label>
            <label aria-hidden="true" className="absolute -left-[10000px] top-auto h-px w-px overflow-hidden">Leave this field empty
              <input name="website" tabIndex={-1} autoComplete="off" />
            </label>
            <button type="submit" disabled={state === "sending"} className="min-h-14 bg-[#22221F] px-6 text-[10px] tracking-[0.2em] text-[#F3EFE7] transition-colors hover:bg-[#C4AD89] hover:text-[#22221F] disabled:cursor-wait disabled:opacity-60">
              {state === "sending" ? "SENDING…" : "SUBMIT DETAILS"}
            </button>
            <p role="status" aria-live="polite" className={`min-h-6 text-xs leading-5 ${state === "error" ? "text-red-800" : "text-[#22221F]/70"}`}>{message}</p>
            <p className="text-[10px] leading-5 text-[#22221F]/50">By submitting, you agree that Maison Évrand may use these details to respond to your enquiry. Marketing updates are optional and only sent if you tick the box.</p>
          </div>
        </form>
      </section>
    </main>
  );
}
