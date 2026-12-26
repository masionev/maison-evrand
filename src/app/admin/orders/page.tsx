"use client";

import { useState } from "react";
import StoreHeader from "@/components/StoreHeader";

type Order = {
  order_id: string; razorpay_order_id: string; razorpay_payment_id: string | null;
  customer_name: string; customer_email: string; customer_phone: string;
  address_line1: string; address_line2: string | null; city: string; state_region: string | null;
  postal_code: string; country_code: string; amount_minor: number; currency: string;
  items_json: string; payment_status: string; fulfilment_status: string;
  payment_receipt_email_status: string; order_confirmation_email_status: string;
  admin_approved_at: string | null; admin_approved_by: string | null; confirmation_due_at: string | null;
  carrier_name: string | null; tracking_number: string | null; tracking_url: string | null;
  shipping_email_status: string; created_at: string;
};
const money = (minor: number, currency: string) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency }).format(minor / 100);

export default function AdminOrdersPage() {
  const [secret, setSecret] = useState("");
  const [orders, setOrders] = useState<Order[]>([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState("");
  const [tracking, setTracking] = useState<Record<string, { carrier: string; number: string; url: string }>>({});
  const [loaded, setLoaded] = useState(false);

  async function loadOrders() {
    if (!secret.trim()) { setError("Enter the private Admin API secret."); return; }
    setBusy("load"); setError(""); setNotice("");
    try {
      const response = await fetch("/api/admin/orders?limit=100", {
        headers: { Authorization: "Bearer " + secret }, cache: "no-store",
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not load orders.");
      setOrders(data.orders || []); setLoaded(true);
    } catch (e) { setError(e instanceof Error ? e.message : "Could not load orders."); }
    finally { setBusy(""); }
  }

  async function approveOrder(order: Order) {
    setBusy(order.order_id); setError(""); setNotice("");
    try {
      const response = await fetch("/api/admin/orders", {
        method: "POST", headers: { Authorization: "Bearer " + secret, "Content-Type": "application/json" },
        body: JSON.stringify({ action: "approve_order", order_id: order.order_id }),
      });
      const data = await response.json();
      if (!response.ok || !data.ok) throw new Error(data.error || "Could not approve this order.");
      setNotice(data.email_sent ? "Order approved. The customer confirmation email has been sent." :
        "Order approved. Confirmation email status: " + (data.email_status || "not sent") + ". Check email configuration or retry after resolving it.");
      await loadOrders();
    } catch (e) { setError(e instanceof Error ? e.message : "Could not approve this order."); }
    finally { setBusy(""); }
  }

  async function retryEmail(order: Order, action: "retry_payment_receipt_email" | "retry_order_confirmation_email") {
    setBusy(order.order_id); setError(""); setNotice("");
    try {
      const response = await fetch("/api/admin/orders", {
        method: "POST", headers: { Authorization: "Bearer " + secret, "Content-Type": "application/json" },
        body: JSON.stringify({ action, order_id: order.order_id }),
      });
      const data = await response.json();
      if (!response.ok || !data.ok) throw new Error(data.error || "Email could not be sent.");
      setNotice("Email sent successfully.");
      await loadOrders();
    } catch (e) { setError(e instanceof Error ? e.message : "Email could not be sent."); }
    finally { setBusy(""); }
  }

  async function saveTracking(order: Order) {
    const values = tracking[order.order_id] || {
      carrier: order.carrier_name || "", number: order.tracking_number || "", url: order.tracking_url || "",
    };
    if (!values.carrier.trim() || !values.number.trim() || !values.url.trim()) {
      setError("Enter the carrier name, tracking number and secure tracking URL."); return;
    }
    setBusy(order.order_id); setError(""); setNotice("");
    try {
      const response = await fetch("/api/admin/orders", {
        method: "PATCH", headers: { Authorization: "Bearer " + secret, "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "set_tracking", order_id: order.order_id, carrier_name: values.carrier,
          tracking_number: values.number, tracking_url: values.url,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not save tracking.");
      setNotice(data.email_sent ? "Tracking saved. The customer has been notified." :
        "Tracking saved. Shipping email status: " + (data.email_status || "not sent") + ".");
      await loadOrders();
    } catch (e) { setError(e instanceof Error ? e.message : "Could not save tracking."); }
    finally { setBusy(""); }
  }

  return <main className="min-h-screen bg-[#F3EFE7] text-[#22221F]">
    <StoreHeader />
    <section className="mx-auto max-w-6xl px-6 py-14">
      <p className="text-[9px] tracking-[0.25em] text-[#C4AD89]">MAISON ÉVRAND / PRIVATE OPERATIONS</p>
      <h1 className="mt-4 font-serif text-5xl">Orders.</h1>
      <p className="mt-4 max-w-2xl text-sm leading-7 text-[#22221F]/70">
        Review verified payments, confirm supplier availability, approve customer orders and send dispatch tracking.
      </p>
      <div className="mt-8 max-w-xl border border-[#C4AD89] p-5">
        <label className="block text-[10px] tracking-[0.15em]">PRIVATE ADMIN API SECRET
          <input type="password" autoComplete="off" value={secret} onChange={e => setSecret(e.target.value)}
            className="mt-2 w-full border-b border-[#C4AD89] bg-transparent py-3 text-sm tracking-normal outline-none"
            placeholder="Enter the Cloudflare ADMIN_API_SECRET" />
        </label>
        <button onClick={loadOrders} disabled={busy !== ""} className="mt-5 bg-[#22221F] px-6 py-3 text-[10px] tracking-[0.15em] text-[#F3EFE7] disabled:opacity-50">
          {busy === "load" ? "LOADING…" : "LOAD ORDERS"}
        </button>
      </div>
      {error && <p role="alert" className="mt-5 border border-red-800/30 bg-red-50 p-4 text-sm text-red-900">{error}</p>}
      {notice && <p role="status" className="mt-5 border border-[#C4AD89] bg-[#EAE3D8] p-4 text-sm">{notice}</p>}
      {loaded && orders.length === 0 && <p className="mt-8 text-sm">No recorded orders were returned.</p>}
      <div className="mt-8 space-y-6">
        {orders.map(order => {
          let items: Array<{ name: string; size: string; colour: string; quantity: number }> = [];
          try { items = JSON.parse(order.items_json); } catch {}
          const values = tracking[order.order_id] || {
            carrier: order.carrier_name || "", number: order.tracking_number || "", url: order.tracking_url || "",
          };
          const address = [order.address_line1, order.address_line2, order.city, order.state_region, order.postal_code, order.country_code]
            .filter(Boolean).join(", ");
          const paid = order.payment_status === "paid" || order.payment_status === "partially_refunded";
          return <article key={order.order_id} className="border border-[#C4AD89] p-5 md:p-7">
            <div className="flex flex-wrap justify-between gap-3">
              <div><p className="font-serif text-xl">{order.order_id}</p>
                <p className="mt-1 text-xs text-[#22221F]/60">{order.created_at}</p>
              </div>
              <div className="text-right"><p className="text-sm font-semibold">{money(order.amount_minor, order.currency)}</p>
                <p className="mt-1 text-xs uppercase tracking-wider">{order.payment_status} · {order.fulfilment_status}</p>
              </div>
            </div>
            <div className="mt-5 grid gap-4 border-y border-[#C4AD89]/60 py-4 md:grid-cols-2">
              <div><p className="text-[9px] tracking-[0.15em] text-[#8D7658]">CUSTOMER</p>
                <p className="mt-1 text-sm">{order.customer_name}</p><p className="text-sm">{order.customer_email}</p><p className="text-sm">{order.customer_phone}</p>
              </div>
              <div><p className="text-[9px] tracking-[0.15em] text-[#8D7658]">DELIVERY ADDRESS</p><p className="mt-1 text-sm leading-6">{address}</p></div>
            </div>
            <div className="mt-4"><p className="text-[9px] tracking-[0.15em] text-[#8D7658]">ITEMS</p>
              <ul className="mt-2 space-y-1 text-sm">{items.map((item, i) =>
                <li key={i}>{item.name} — {item.size} / {item.colour} × {item.quantity}</li>)}</ul>
            </div>
            <div className="mt-4 grid gap-2 text-xs text-[#22221F]/70">
              <p>Razorpay Order ID: {order.razorpay_order_id}</p>
              <p>Razorpay Payment ID: {order.razorpay_payment_id || "Not recorded"}</p>
              <p>Payment receipt email: {order.payment_receipt_email_status || "pending"} · Order confirmation email: {order.order_confirmation_email_status || "pending"}</p>
              <p>Confirmation target (within 48 hours): {order.confirmation_due_at || "Review required"}</p>
              <p>Admin approval: {order.admin_approved_at ? "Approved " + order.admin_approved_at : "Awaiting your approval"}</p>
              <p>Shipping email: {order.shipping_email_status || "pending"}</p>
            </div>
            {paid && <div className="mt-3 flex flex-wrap gap-3">
              {order.payment_receipt_email_status !== "sent" && <button onClick={() => retryEmail(order, "retry_payment_receipt_email")} disabled={busy !== ""}
                className="border border-[#8D7658] px-4 py-2 text-[9px] tracking-[0.12em] disabled:opacity-50">RETRY PAYMENT RECEIPT EMAIL</button>}
              {order.admin_approved_at && order.order_confirmation_email_status !== "sent" && <button onClick={() => retryEmail(order, "retry_order_confirmation_email")} disabled={busy !== ""}
                className="border border-[#8D7658] px-4 py-2 text-[9px] tracking-[0.12em] disabled:opacity-50">RETRY ORDER CONFIRMATION EMAIL</button>}
            </div>}
            {paid && !order.admin_approved_at && <div className="mt-5 border-t border-[#C4AD89] pt-5">
              <p className="text-sm">Confirm supplier availability and review the order details before approving.</p>
              <button onClick={() => approveOrder(order)} disabled={busy !== ""}
                className="mt-3 bg-[#22221F] px-6 py-3 text-[9px] tracking-[0.15em] text-[#F3EFE7] disabled:opacity-50">
                {busy === order.order_id ? "APPROVING…" : "APPROVE & EMAIL CUSTOMER"}
              </button>
            </div>}
            {paid && order.admin_approved_at && <div className="mt-5 border-t border-[#C4AD89] pt-5">
              <p className="text-[9px] tracking-[0.15em] text-[#8D7658]">DISPATCH DETAILS</p>
              <div className="mt-3 grid gap-3 md:grid-cols-[1fr_1fr_1.5fr_auto]">
                <input aria-label="Carrier name" value={values.carrier}
                  onChange={e => setTracking(current => ({ ...current, [order.order_id]: { ...values, carrier: e.target.value } }))}
                  placeholder="Carrier (e.g. DHL)" className="border-b border-[#C4AD89] bg-transparent px-2 py-3 text-sm outline-none" />
                <input aria-label="Carrier tracking number" value={values.number}
                  onChange={e => setTracking(current => ({ ...current, [order.order_id]: { ...values, number: e.target.value } }))}
                  placeholder="Tracking number" className="border-b border-[#C4AD89] bg-transparent px-2 py-3 text-sm outline-none" />
                <input aria-label="Carrier tracking URL" value={values.url}
                  onChange={e => setTracking(current => ({ ...current, [order.order_id]: { ...values, url: e.target.value } }))}
                  placeholder="https://carrier.example/track/…" className="border-b border-[#C4AD89] bg-transparent px-2 py-3 text-sm outline-none" />
                <button onClick={() => saveTracking(order)} disabled={busy !== ""}
                  className="bg-[#22221F] px-5 py-3 text-[9px] tracking-[0.15em] text-[#F3EFE7] disabled:opacity-50">
                  {busy === order.order_id ? "SAVING…" : "SAVE & NOTIFY"}
                </button>
              </div>
              {order.tracking_url && <a href={order.tracking_url} target="_blank" rel="noreferrer"
                className="mt-3 inline-block text-xs underline underline-offset-4">Open carrier tracking</a>}
            </div>}
          </article>;
        })}
      </div>
    </section>
  </main>;
}
