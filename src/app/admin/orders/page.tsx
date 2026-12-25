"use client";

import { useState } from "react";
import StoreHeader from "@/components/StoreHeader";

type Order = {
  order_id: string; customer_name: string; customer_email: string; country_code: string;
  amount_minor: number; currency: string; items_json: string; payment_status: string;
  fulfilment_status: string; tracking_number: string | null; tracking_url: string | null;
  confirmation_email_status: string; shipping_email_status: string; created_at: string;
};
const money = (minor: number, currency: string) => new Intl.NumberFormat("en-US", { style: "currency", currency }).format(minor / 100);

export default function AdminOrdersPage() {
  const [secret, setSecret] = useState("");
  const [orders, setOrders] = useState<Order[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const [tracking, setTracking] = useState<Record<string, { number: string; url: string }>>({});
  const [loaded, setLoaded] = useState(false);

  async function loadOrders() {
    if (!secret.trim()) { setError("Enter the private Admin API secret."); return; }
    setBusy("load"); setError("");
    try {
      const response = await fetch("/api/admin/orders?limit=100", { headers: { Authorization: "Bearer " + secret }, cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not load orders.");
      setOrders(data.orders || []); setLoaded(true);
    } catch (e) { setError(e instanceof Error ? e.message : "Could not load orders."); }
    finally { setBusy(""); }
  }
  async function saveTracking(order: Order) {
    const values = tracking[order.order_id] || { number: order.tracking_number || "", url: order.tracking_url || "" };
    if (!values.number.trim() || !values.url.trim()) { setError("Enter both the carrier tracking number and secure tracking URL."); return; }
    setBusy(order.order_id); setError("");
    try {
      const response = await fetch("/api/admin/orders", {
        method: "PATCH", headers: { Authorization: "Bearer " + secret, "Content-Type": "application/json" },
        body: JSON.stringify({ action: "set_tracking", order_id: order.order_id, tracking_number: values.number, tracking_url: values.url }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not save tracking.");
      await loadOrders();
      if (!data.email_sent) setError("Tracking saved. Customer email was not sent (" + (data.email_status || "not configured") + ").");
    } catch (e) { setError(e instanceof Error ? e.message : "Could not save tracking."); }
    finally { setBusy(""); }
  }

  return <main className="min-h-screen bg-[#F3EFE7] text-[#22221F]">
    <StoreHeader />
    <section className="mx-auto max-w-6xl px-6 py-14">
      <p className="text-[9px] tracking-[0.25em] text-[#C4AD89]">MAISON ÉVRAND / PRIVATE OPERATIONS</p>
      <h1 className="mt-4 font-serif text-5xl">Orders.</h1>
      <p className="mt-4 max-w-2xl text-sm leading-7 text-[#22221F]/70">View recorded payment orders and add carrier tracking after the supplier confirms dispatch. This page does not place supplier orders or initiate refunds.</p>
      <div className="mt-8 max-w-xl border border-[#C4AD89] p-5">
        <label className="block text-[10px] tracking-[0.15em]">PRIVATE ADMIN API SECRET
          <input type="password" autoComplete="off" value={secret} onChange={e => setSecret(e.target.value)} className="mt-2 w-full border-b border-[#C4AD89] bg-transparent py-3 text-sm tracking-normal outline-none" placeholder="Enter the Cloudflare ADMIN_API_SECRET" />
        </label>
        <button onClick={loadOrders} disabled={busy !== ""} className="mt-5 bg-[#22221F] px-6 py-3 text-[10px] tracking-[0.15em] text-[#F3EFE7] disabled:opacity-50">{busy === "load" ? "LOADING…" : "LOAD ORDERS"}</button>
      </div>
      {error && <p role="alert" className="mt-5 border border-red-800/30 bg-red-50 p-4 text-sm text-red-900">{error}</p>}
      {loaded && orders.length === 0 && <p className="mt-8 text-sm">No recorded orders were returned.</p>}
      <div className="mt-8 space-y-6">
        {orders.map(order => {
          let items: Array<{ name: string; size: string; colour: string; quantity: number }> = [];
          try { items = JSON.parse(order.items_json); } catch {}
          const values = tracking[order.order_id] || { number: order.tracking_number || "", url: order.tracking_url || "" };
          return <article key={order.order_id} className="border border-[#C4AD89] p-5 md:p-7">
            <div className="flex flex-wrap justify-between gap-3">
              <div><p className="font-serif text-xl">{order.order_id}</p><p className="mt-1 text-xs text-[#22221F]/60">{order.customer_name} · {order.customer_email} · {order.country_code}</p></div>
              <div className="text-right"><p className="text-sm font-semibold">{money(order.amount_minor, order.currency)}</p><p className="mt-1 text-xs uppercase tracking-wider">{order.payment_status} · {order.fulfilment_status}</p></div>
            </div>
            <ul className="mt-4 space-y-1 text-sm">{items.map((item, i) => <li key={i}>{item.name} — {item.size} / {item.colour} × {item.quantity}</li>)}</ul>
            <p className="mt-4 text-xs text-[#22221F]/60">Payment email: {order.confirmation_email_status} · Shipping email: {order.shipping_email_status || "not configured"}</p>
            {order.payment_status === "paid" || order.payment_status === "partially_refunded" ? <div className="mt-5 grid gap-3 md:grid-cols-[1fr_2fr_auto]">
              <input aria-label="Carrier tracking number" value={values.number} onChange={e => setTracking(current => ({ ...current, [order.order_id]: { ...values, number: e.target.value } }))} placeholder="Tracking number" className="border-b border-[#C4AD89] bg-transparent px-2 py-3 text-sm outline-none" />
              <input aria-label="Carrier tracking URL" value={values.url} onChange={e => setTracking(current => ({ ...current, [order.order_id]: { ...values, url: e.target.value } }))} placeholder="https://carrier.example/track/…" className="border-b border-[#C4AD89] bg-transparent px-2 py-3 text-sm outline-none" />
              <button onClick={() => saveTracking(order)} disabled={busy !== ""} className="bg-[#22221F] px-5 py-3 text-[9px] tracking-[0.15em] text-[#F3EFE7] disabled:opacity-50">{busy === order.order_id ? "SAVING…" : "SAVE & NOTIFY"}</button>
            </div> : <p className="mt-4 text-xs text-[#22221F]/60">Tracking can be added after payment is verified.</p>}
            {order.tracking_url && <a href={order.tracking_url} target="_blank" rel="noreferrer" className="mt-3 inline-block text-xs underline underline-offset-4">Open carrier tracking</a>}
          </article>;
        })}
      </div>
    </section>
  </main>;
}
