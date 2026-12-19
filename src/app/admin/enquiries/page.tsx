"use client";

import { useCallback, useState } from "react";
import StoreHeader from "@/components/StoreHeader";

type Enquiry = {
  id: string; customer_name: string; customer_email: string; customer_phone: string;
  address_line1: string; address_line2: string | null; city: string; state_region: string | null;
  postal_code: string; country_code: string; items_json: string; item_subtotal_minor: number;
  currency: string; status: "new" | "reviewing" | "replied" | "closed";
  support_email_status: string; created_at: string;
};
const queues = ["new", "reviewing", "replied", "closed"] as const;
const money = (minor: number) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(minor / 100);

export default function AdminEnquiriesPage() {
  const [token, setToken] = useState("");
  const [status, setStatus] = useState<(typeof queues)[number]>("new");
  const [enquiries, setEnquiries] = useState<Enquiry[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const load = useCallback(async (nextStatus = status) => {
    if (!token.trim()) { setError("Enter the private admin token."); return; }
    setLoading(true); setError("");
    try {
      const response = await fetch("/api/admin/enquiries?status=" + nextStatus, { headers: { "x-admin-review-token": token } });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not load enquiries.");
      setEnquiries(data.enquiries || []);
      setStatus(nextStatus);
    } catch (e) { setError(e instanceof Error ? e.message : "Could not load enquiries."); }
    finally { setLoading(false); }
  }, [status, token]);
  const updateStatus = async (id: string, nextStatus: Enquiry["status"]) => {
    setError("");
    try {
      const response = await fetch("/api/admin/enquiries", { method: "PATCH", headers: {
        "Content-Type": "application/json", "x-admin-review-token": token,
      }, body: JSON.stringify({ id, status: nextStatus }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not update enquiry.");
      await load(status);
    } catch (e) { setError(e instanceof Error ? e.message : "Could not update enquiry."); }
  };
  return <main className="min-h-screen bg-[#F3EFE7] text-[#22221F]">
    <StoreHeader />
    <section className="mx-auto max-w-5xl px-6 py-14">
      <p className="text-[9px] tracking-[0.25em] text-[#927b5e]">PRIVATE ADMINISTRATION</p>
      <h1 className="mt-3 font-serif text-4xl">Customer enquiries.</h1>
      <p className="mt-4 max-w-2xl text-sm leading-7 text-[#716b61]">Review each request, confirm supplier availability and final delivery costs, then reply to the customer manually. No payment is taken from this page.</p>
      <label className="mt-8 block text-xs tracking-wider">PRIVATE ADMIN TOKEN
        <input type="password" autoComplete="off" value={token} onChange={e => setToken(e.target.value)}
          className="mt-2 w-full max-w-xl border border-[#C4AD89] bg-transparent px-4 py-3 text-sm tracking-normal" />
      </label>
      <div className="mt-5 flex flex-wrap gap-2">
        {queues.map(queue => <button key={queue} type="button" onClick={() => load(queue)}
          className={status === queue ? "border border-[#22221F] bg-[#22221F] px-4 py-2 text-xs text-[#F3EFE7]" : "border border-[#C4AD89] px-4 py-2 text-xs"}>
          {queue.toUpperCase()}
        </button>)}
        <button type="button" disabled={loading} onClick={() => load(status)}
          className="border border-[#C4AD89] px-4 py-2 text-xs disabled:opacity-50">{loading ? "LOADING…" : "LOAD ENQUIRIES"}</button>
      </div>
      {error && <p role="alert" className="mt-5 border border-red-800/30 bg-red-50 p-4 text-sm text-red-900">{error}</p>}
      {!loading && enquiries.length === 0 && <p className="mt-8 border-y border-[#C4AD89] py-8 text-sm text-[#716b61]">No enquiries in this queue.</p>}
      <div className="mt-8 space-y-6">
        {enquiries.map(enquiry => {
          let items: Array<{name:string;size:string;colour:string;quantity:number}> = [];
          try { items = JSON.parse(enquiry.items_json); } catch {}
          const address = [enquiry.address_line1, enquiry.address_line2, enquiry.city, enquiry.state_region, enquiry.postal_code, enquiry.country_code].filter(Boolean).join(", ");
          return <article key={enquiry.id} className="border border-[#C4AD89] p-5 md:p-7">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div><p className="text-xs tracking-wider text-[#927b5e]">{enquiry.id}</p><h2 className="mt-2 font-serif text-2xl">{enquiry.customer_name}</h2>
                <p className="mt-2 text-xs text-[#716b61]">{new Date(enquiry.created_at.replace(" ", "T") + "Z").toLocaleString()}</p></div>
              <span className="text-xs uppercase tracking-wider">{enquiry.status}</span>
            </div>
            <div className="mt-5 grid gap-3 text-sm sm:grid-cols-2">
              <p>Email: <a className="underline" href={"mailto:" + enquiry.customer_email}>{enquiry.customer_email}</a></p>
              <p>Phone: <a className="underline" href={"tel:" + enquiry.customer_phone}>{enquiry.customer_phone}</a></p>
              <p className="sm:col-span-2">Delivery: {address}</p>
            </div>
            <div className="mt-5 border-t border-[#C4AD89] pt-4">
              <p className="text-xs tracking-wider">REQUESTED ITEMS</p>
              {items.map((item, i) => <p key={i} className="mt-2 text-sm">{item.name} · {item.size} · {item.colour} · Qty {item.quantity}</p>)}
              <p className="mt-4 font-serif text-xl">Indicative subtotal: {money(enquiry.item_subtotal_minor)}</p>
              <p className="mt-2 text-xs text-[#716b61]">Support email notification: {enquiry.support_email_status}</p>
            </div>
            <div className="mt-5 flex flex-wrap gap-2">
              {queues.filter(q => q !== status).map(q => <button key={q} type="button" onClick={() => updateStatus(enquiry.id, q)}
                className="border border-[#C4AD89] px-3 py-2 text-xs">MARK {q.toUpperCase()}</button>)}
              <a href={"mailto:" + enquiry.customer_email + "?subject=" + encodeURIComponent("Maison Évrand — your product enquiry " + enquiry.id)}
                className="border border-[#22221F] px-3 py-2 text-xs">REPLY BY EMAIL</a>
            </div>
          </article>;
        })}
      </div>
      <p className="mt-10 border-t border-[#C4AD89] pt-5 text-xs leading-6 text-[#716b61]">Keep customer information private. Verify supplier stock, product specifications, shipping, taxes and duties before sending a final price or payment instructions.</p>
    </section>
  </main>;
}
