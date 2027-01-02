"use client";

import { useState } from "react";
import StoreHeader from "@/components/StoreHeader";
import YoycolOrderReview from "./YoycolOrderReview";
import { orderHasYoycolItems } from "./yoycol-review";

type Order = {
  order_id: string; customer_name: string; customer_email: string; customer_phone: string;
  address_line1: string; address_line2: string | null; city: string; state_region: string | null;
  postal_code: string; country_code: string; amount_minor: number; currency: string;
  items_json: string; payment_status: string; fulfilment_status: string;
  tracking_number: string | null; tracking_url: string | null; razorpay_payment_id?: string | null;
  confirmation_email_status: string; shipping_email_status: string; created_at: string;
};
type Item = { productId?: string; name: string; size: string; colour: string; quantity: number };
type SupplierLine = { supplier: "Yoycol" | "PeaPrint"; item: Item; description: string };
const money = (minor: number, currency: string) => new Intl.NumberFormat("en-US", { style: "currency", currency }).format(minor / 100);

function parseItems(raw: string): Item[] {
  try {
    const value: unknown = JSON.parse(raw);
    if (!Array.isArray(value)) return [];
    return value.filter((item): item is Item => Boolean(item && typeof item === "object" &&
      typeof item.name === "string" && typeof item.size === "string" &&
      typeof item.colour === "string" && Number.isInteger(item.quantity) && item.quantity > 0));
  } catch { return []; }
}
function supplierLines(items: Item[]): SupplierLine[] {
  return items.flatMap(item => {
    if (item.productId === "blazer-001") return [{ supplier: "Yoycol" as const, item, description: "European Blazer" }];
    if (item.productId === "trouser-001") return [{ supplier: "PeaPrint" as const, item, description: "Signature Tailored Trousers" }];
    if (item.productId === "suit-001") return [
      { supplier: "Yoycol" as const, item, description: "Signature Tailored Suit — jacket component" },
      { supplier: "PeaPrint" as const, item, description: "Signature Tailored Suit — trouser component" },
    ];
    return [];
  });
}
function addressText(order: Order): string {
  return [order.customer_name, order.address_line1, order.address_line2, order.city,
    order.state_region, order.postal_code, order.country_code, "Phone: " + order.customer_phone,
    "Email: " + order.customer_email].filter(Boolean).join("\n");
}
function supplierText(order: Order, line: SupplierLine): string {
  return [
    "MAISON ÉVRAND SUPPLIER ORDER — MANUAL REVIEW REQUIRED",
    "Maison order: " + order.order_id,
    "Supplier: " + line.supplier,
    "Supplier product: " + line.description,
    "Size: " + line.item.size,
    "Colour: " + line.item.colour,
    "Quantity: " + line.item.quantity,
    "",
    "SHIP TO",
    addressText(order),
    "",
    "Do not submit or pay until product, variant, shipping, duties and total cost are verified.",
  ].join("\n");
}
function csvCell(value: unknown): string {
  const text = String(value ?? "");
  return '"' + text.replace(/"/g, '""') + '"';
}

const dryRunOrder: Order = {
  order_id: "ME-DRY-RUN-001", customer_name: "Preview Test Customer", customer_email: "test@example.invalid",
  customer_phone: "+1 000 000 0000", address_line1: "100 TEST STREET", address_line2: null,
  city: "New York", state_region: "NY", postal_code: "10001", country_code: "US",
  amount_minor: 0, currency: "USD",
  items_json: JSON.stringify([
    { productId: "blazer-001", name: "European Blazer", size: "M", colour: "Black", quantity: 1 },
    { productId: "trouser-001", name: "Signature Tailored Trousers", size: "M", colour: "Black", quantity: 1 },
    { productId: "suit-001", name: "Signature Tailored Suit", size: "M", colour: "Navy", quantity: 1 },
  ]),
  payment_status: "SIMULATION ONLY", fulfilment_status: "not submitted",
  tracking_number: null, tracking_url: null, confirmation_email_status: "not sent",
  shipping_email_status: "not sent", created_at: "SIMULATION ONLY",
};

export default function AdminOrdersPage() {
  const [secret, setSecret] = useState("");
  const [orders, setOrders] = useState<Order[]>([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState("");
  const [tracking, setTracking] = useState<Record<string, { number: string; url: string }>>({});
  const [loaded, setLoaded] = useState(false);
  const [showDryRun, setShowDryRun] = useState(false);
  const [reviewOrder, setReviewOrder] = useState<{ order: Order; testMode: boolean } | null>(null);

  const paidOrders = orders.filter(order => order.payment_status === "paid" || order.payment_status === "partially_refunded");
  const unpaidOrders = orders.filter(order => order.payment_status === "created" || order.payment_status === "failed");
  const peaPrintRows = paidOrders.flatMap(order => supplierLines(parseItems(order.items_json))
    .filter(line => line.supplier === "PeaPrint")
    .map(line => ({ order, line })));

  async function copyText(value: string, label: string) {
    try {
      await navigator.clipboard.writeText(value);
      setNotice(label + " copied. Paste it into the supplier website and verify every field.");
      setError("");
    } catch {
      setError("Clipboard access was blocked. Select and copy the supplier details manually.");
    }
  }
  function exportPeaPrintCsv() {
    if (!peaPrintRows.length) { setError("There are no paid PeaPrint items to export."); return; }
    const headers = ["Maison Order ID", "Customer Name", "Phone", "Email", "Address 1", "Address 2", "City", "State/Region", "Postal Code", "Country", "Product", "Size", "Colour", "Quantity"];
    const rows = peaPrintRows.map(({ order, line }) => [
      order.order_id, order.customer_name, order.customer_phone, order.customer_email,
      order.address_line1, order.address_line2 || "", order.city, order.state_region || "",
      order.postal_code, order.country_code, line.description, line.item.size, line.item.colour, line.item.quantity,
    ]);
    const csv = [headers, ...rows].map(row => row.map(csvCell).join(",")).join("\r\n");
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url; anchor.download = "maison-evrand-peaprint-orders.csv";
    document.body.appendChild(anchor); anchor.click(); anchor.remove(); URL.revokeObjectURL(url);
    setNotice("PeaPrint CSV exported. Import it as a draft, then verify each product and address before ordering.");
    setError("");
  }
  async function loadOrders() {
    if (!secret.trim()) { setError("Enter the private Admin API secret."); return; }
    setBusy("load"); setError(""); setNotice("");
    try {
      const response = await fetch("/api/admin/orders?limit=100", { headers: { Authorization: "Bearer " + secret }, cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not load orders.");
      setOrders(data.orders || []); setLoaded(true);
    } catch (e) { setError(e instanceof Error ? e.message : "Could not load orders."); }
    finally { setBusy(""); }
  }
  async function deleteUnpaidOrder(order: Order) {
    if (order.payment_status !== "created" && order.payment_status !== "failed") return;
    if (order.razorpay_payment_id) { setError("This order has a recorded payment and cannot be deleted here."); return; }
    if (!window.confirm("Delete this unpaid test order " + order.order_id + "? This permanently removes its order record from this environment.")) return;
    setBusy("delete-" + order.order_id); setError(""); setNotice("");
    try {
      const response = await fetch("/api/admin/orders", {
        method: "DELETE",
        headers: { Authorization: "Bearer " + secret, "Content-Type": "application/json" },
        body: JSON.stringify({ order_id: order.order_id }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not delete this order.");
      setOrders(current => current.filter(item => item.order_id !== order.order_id));
      setNotice("Unpaid test order deleted from this Preview environment.");
    } catch (e) { setError(e instanceof Error ? e.message : "Could not delete this order."); }
    finally { setBusy(""); }
  }

  async function saveTracking(order: Order) {
    const values = tracking[order.order_id] || { number: order.tracking_number || "", url: order.tracking_url || "" };
    if (!values.number.trim() || !values.url.trim()) { setError("Enter both the carrier tracking number and secure tracking URL."); return; }
    setBusy(order.order_id); setError(""); setNotice("");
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
      <p className="mt-4 max-w-2xl text-sm leading-7 text-[#22221F]/70">Review paid orders and prepare supplier handoffs. This queue copies details and exports a PeaPrint draft file; it does not submit supplier orders or make supplier payments.</p>
      <a href="/admin/shipping" className="mt-4 inline-block text-[10px] tracking-[0.14em] underline underline-offset-4">MANAGE VERIFIED CHECKOUT SHIPPING RATES</a>
      <div className="mt-8 max-w-xl border border-[#C4AD89] p-5">
        <label className="block text-[10px] tracking-[0.15em]">PRIVATE ADMIN API SECRET
          <input type="password" autoComplete="off" value={secret} onChange={e => setSecret(e.target.value)} className="mt-2 w-full border-b border-[#C4AD89] bg-transparent py-3 text-sm tracking-normal outline-none" placeholder="Enter the Cloudflare ADMIN_API_SECRET" />
        </label>
        <button onClick={loadOrders} disabled={busy !== ""} className="mt-5 bg-[#22221F] px-6 py-3 text-[10px] tracking-[0.15em] text-[#F3EFE7] disabled:opacity-50">{busy === "load" ? "LOADING…" : "LOAD ORDERS"}</button>
      </div>
      <section className="mt-8 max-w-6xl border border-[#C4AD89] p-5 md:p-7">
        <p className="text-[9px] tracking-[0.2em] text-[#9B805B]">SAFE TEST / NO DATABASE WRITE</p>
        <h2 className="mt-2 font-serif text-2xl">Fulfilment dry run.</h2>
        <p className="mt-2 text-sm leading-6 text-[#22221F]/70">This local-only simulation checks the product-to-supplier mapping and address display. It is not a customer order, is never saved to D1, does not appear in the paid queue, and cannot contact Yoycol, PeaPrint, Razorpay, or customers.</p>
        <div className="mt-5 flex flex-wrap gap-3">
          <button type="button" onClick={() => setShowDryRun(value => !value)} className="bg-[#22221F] px-5 py-3 text-[9px] tracking-[0.15em] text-[#F3EFE7]">{showDryRun ? "HIDE DRY RUN" : "RUN SAFE DRY RUN"}</button>
          <button type="button" onClick={() => setReviewOrder({ order: dryRunOrder, testMode: true })} className="border border-[#22221F] px-5 py-3 text-[9px] tracking-[0.15em]">REVIEW YOYCOL DRY RUN</button>
        </div>
        {showDryRun && <div className="mt-5 border border-[#C4AD89]/70 bg-white/40 p-4">
          <div className="flex flex-wrap justify-between gap-2">
            <div><p className="font-serif text-lg">{dryRunOrder.order_id}</p><p className="mt-1 text-xs">{dryRunOrder.customer_name} · {dryRunOrder.country_code}</p></div>
            <p className="text-[10px] font-semibold tracking-wider">SIMULATED — NOT PAID</p>
          </div>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <div><p className="text-[9px] tracking-[0.15em] text-[#9B805B]">TEST DELIVERY ADDRESS</p><p className="mt-2 whitespace-pre-line text-xs leading-5">{addressText(dryRunOrder)}</p></div>
            <div className="space-y-3">
              {supplierLines(parseItems(dryRunOrder.items_json)).map((line, index) => <div key={line.supplier + index} className="border border-[#C4AD89]/70 p-3">
                <p className="text-[9px] font-semibold tracking-[0.12em]">{line.supplier.toUpperCase()}</p>
                <p className="mt-1 text-xs">{line.description}</p>
                <p className="mt-1 text-xs">{line.item.size} · {line.item.colour} · Qty {line.item.quantity}</p>
                <p className="mt-2 text-[9px] uppercase tracking-wider text-[#9B805B]">Mapping only — not submitted</p>
              </div>)}
            </div>
          </div>
          <p className="mt-4 border-t border-[#C4AD89]/70 pt-3 text-xs font-semibold">Expected result: 1 Yoycol blazer line + 1 PeaPrint trouser line + 1 Yoycol suit-jacket line + 1 PeaPrint suit-trouser line. No external action performed.</p>
        </div>}
      </section>
      {error && <p role="alert" className="mt-5 border border-red-800/30 bg-red-50 p-4 text-sm text-red-900">{error}</p>}
      {notice && <p role="status" className="mt-5 border border-[#C4AD89] p-4 text-sm">{notice}</p>}

      {reviewOrder && (
        <YoycolOrderReview
          key={reviewOrder.order.order_id + ":" + String(reviewOrder.testMode)}
          order={reviewOrder.order}
          secret={secret}
          initialTestMode={reviewOrder.testMode}
          onClose={() => setReviewOrder(null)}
        />
      )}

      {loaded && <section className="mt-10 border border-[#C4AD89] p-5 md:p-7">
        <p className="text-[9px] tracking-[0.2em] text-[#9B805B]">SUPPLIER HANDOFF / PREVIEW</p>
        <h2 className="mt-2 font-serif text-3xl">Fulfilment queue.</h2>
        <p className="mt-2 text-sm leading-6 text-[#22221F]/70">Only paid or partially refunded orders appear here. Suit orders are split into a Yoycol jacket task and a PeaPrint trouser task because they ship separately.</p>
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <span className="text-xs">{paidOrders.length} paid orders · {peaPrintRows.length} PeaPrint lines</span>
          <button onClick={exportPeaPrintCsv} disabled={!peaPrintRows.length} className="bg-[#22221F] px-5 py-3 text-[9px] tracking-[0.12em] text-[#F3EFE7] disabled:opacity-40">EXPORT PEAPRINT CSV</button>
        </div>
        {paidOrders.length === 0 && <p className="mt-5 text-sm">No paid orders are currently in the supplier queue.</p>}
        <div className="mt-6 space-y-4">
          {paidOrders.map(order => {
            const lines = supplierLines(parseItems(order.items_json));
            return <article key={order.order_id} className="border border-[#C4AD89]/70 p-4">
              <div className="flex flex-wrap justify-between gap-2">
                <div><p className="font-serif text-lg">{order.order_id}</p><p className="mt-1 text-xs">{order.customer_name} · {order.country_code}</p></div>
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-xs uppercase tracking-wider">{order.payment_status}</p>
                  {orderHasYoycolItems(order) ? (
                    <button
                      type="button"
                      onClick={() => setReviewOrder({ order, testMode: true })}
                      className="bg-[#22221F] px-3 py-2 text-[9px] tracking-[0.12em] text-[#F3EFE7]"
                    >
                      PREPARE YOYCOL ORDER
                    </button>
                  ) : (
                    <span className="border border-[#C4AD89] px-2.5 py-1 text-[9px] tracking-[0.1em] text-[#9B805B]">
                      PEAPRINT ONLY
                    </span>
                  )}
                </div>
              </div>
              <div className="mt-3 grid gap-3 md:grid-cols-2">
                <div className="bg-white/50 p-3">
                  <p className="text-[9px] tracking-[0.15em] text-[#9B805B]">DELIVERY ADDRESS</p>
                  <p className="mt-2 whitespace-pre-line text-xs leading-5">{addressText(order)}</p>
                  <button onClick={() => copyText(addressText(order), "Delivery address")} className="mt-3 border border-[#22221F] px-3 py-2 text-[9px] tracking-wider">COPY ADDRESS</button>
                </div>
                <div className="space-y-2">
                  {lines.map((line, index) => <div key={line.supplier + index} className="bg-white/50 p-3">
                    <p className="text-[9px] tracking-[0.15em] text-[#9B805B]">{line.supplier.toUpperCase()} / {line.description.toUpperCase()}</p>
                    <p className="mt-2 text-xs">{line.item.size} · {line.item.colour} · Qty {line.item.quantity}</p>
                    <button onClick={() => copyText(supplierText(order, line), line.supplier + " order details")} className="mt-3 border border-[#22221F] px-3 py-2 text-[9px] tracking-wider">COPY SUPPLIER ORDER</button>
                  </div>)}
                  {!lines.length && <p className="text-xs">No recognised supplier mapping. Review this item manually.</p>}
                </div>
              </div>
            </article>;
          })}
        </div>
      </section>}

      {loaded && unpaidOrders.length > 0 && <section className="mt-8 border border-[#C4AD89] p-5 md:p-7">
        <p className="text-[9px] tracking-[0.2em] text-[#9B805B]">NOT PAID / TEST ORDERS</p>
        <h2 className="mt-2 font-serif text-2xl">Pending orders.</h2>
        <p className="mt-2 text-sm leading-6 text-[#22221F]/70">These orders have not been confirmed as paid and are excluded from supplier fulfilment. Delete only orders you recognise as tests. Paid orders and orders with a payment reference cannot be deleted here.</p>
        <div className="mt-5 space-y-3">
          {unpaidOrders.map(order => <div key={order.order_id} className="flex flex-wrap items-center justify-between gap-3 border border-[#C4AD89]/70 bg-white/40 p-4">
            <div><p className="text-xs font-semibold">{order.order_id}</p><p className="mt-1 text-xs">{order.customer_name} · {order.customer_email} · {order.country_code}</p><p className="mt-1 text-[10px] uppercase tracking-wider">{order.payment_status} · {money(order.amount_minor, order.currency)}</p></div>
            <button onClick={() => deleteUnpaidOrder(order)} disabled={busy !== "" || Boolean(order.razorpay_payment_id)} className="border border-red-800/50 px-4 py-2 text-[9px] tracking-[0.12em] text-red-900 disabled:opacity-40">{busy === "delete-" + order.order_id ? "DELETING…" : "DELETE TEST ORDER"}</button>
          </div>)}
        </div>
      </section>}
      {loaded && orders.length === 0 && <p className="mt-8 text-sm">No recorded orders were returned.</p>}
      <div className="mt-8 space-y-6">
        {orders.map(order => {
          const items = parseItems(order.items_json);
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
