"use client";

import { useState } from "react";
import StoreHeader from "@/components/StoreHeader";

type Order = {
  order_id: string;
  payment_status: string;
  fulfilment_status: string;
  tracking_number: string | null;
  tracking_url: string | null;
  placed_at: string;
};
const statusLabel = (value: string) => value.replaceAll("_", " ").replace(/\b\w/g, c => c.toUpperCase());

export default function TrackOrderPage() {
  const [orderId, setOrderId] = useState("");
  const [email, setEmail] = useState("");
  const [order, setOrder] = useState<Order | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function lookup(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true); setError(""); setOrder(null);
    try {
      const response = await fetch("/api/track-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ order_id: orderId.trim(), email: email.trim() }),
        cache: "no-store",
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "We could not find your order.");
      setOrder(data.order);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Order tracking is temporarily unavailable.");
    } finally { setBusy(false); }
  }

  return <main className="min-h-screen bg-[#F3EFE7] text-[#22221F]">
    <StoreHeader />
    <section className="mx-auto max-w-2xl px-6 py-16">
      <p className="text-[9px] tracking-[0.25em] text-[#927b5e]">MAISON ÉVRAND / CLIENT CARE</p>
      <h1 className="mt-4 font-serif text-5xl">Track your order.</h1>
      <p className="mt-5 text-sm leading-7 text-[#716b61]">Enter the order reference from your confirmation email and the email address used at checkout. Your details are checked securely.</p>
      <form onSubmit={lookup} className="mt-9 space-y-5 border border-[#C4AD89] p-6">
        <label className="block text-[10px] tracking-[0.15em]">ORDER REFERENCE
          <input required value={orderId} onChange={e => setOrderId(e.target.value)} placeholder="ME-…" autoComplete="off"
            className="mt-2 w-full border-b border-[#C4AD89] bg-transparent py-3 text-sm tracking-normal outline-none" />
        </label>
        <label className="block text-[10px] tracking-[0.15em]">EMAIL ADDRESS
          <input required type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email"
            className="mt-2 w-full border-b border-[#C4AD89] bg-transparent py-3 text-sm tracking-normal outline-none" />
        </label>
        <button disabled={busy} className="bg-[#22221F] px-7 py-3 text-[10px] tracking-[0.15em] text-[#F3EFE7] disabled:opacity-50">{busy ? "CHECKING…" : "FIND MY ORDER"}</button>
      </form>
      {error && <p role="alert" className="mt-5 border border-red-800/30 bg-red-50 p-4 text-sm text-red-900">{error}</p>}
      {order && <section aria-live="polite" className="mt-8 border border-[#C4AD89] p-6">
        <p className="text-[9px] tracking-[0.2em] text-[#927b5e]">ORDER FOUND</p>
        <h2 className="mt-2 font-serif text-2xl">{order.order_id}</h2>
        <p className="mt-5 text-sm">Payment: <strong>{statusLabel(order.payment_status)}</strong></p>
        <p className="mt-2 text-sm">Order status: <strong>{statusLabel(order.fulfilment_status)}</strong></p>
        {order.tracking_number && <p className="mt-4 text-sm">Tracking number: <strong>{order.tracking_number}</strong></p>}
        {order.tracking_url && <a href={order.tracking_url} target="_blank" rel="noreferrer" className="mt-5 inline-block border-b border-[#22221F] pb-1 text-sm">Track with the carrier</a>}
        {!order.tracking_url && <p className="mt-5 text-sm text-[#716b61]">Tracking will appear here once your order has been dispatched.</p>}
      </section>}
      <p className="mt-8 text-xs leading-6 text-[#716b61]">Need assistance? Email <a className="underline" href="mailto:maison.evrand.support@gmail.com">maison.evrand.support@gmail.com</a>.</p>
    </section>
  </main>;
}
