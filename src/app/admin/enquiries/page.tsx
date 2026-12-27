"use client";

import { useCallback, useState } from "react";
import StoreHeader from "@/components/StoreHeader";

type Enquiry = {
  id: string; customer_name: string; customer_email: string; customer_phone: string;
  address_line1: string; address_line2: string | null; city: string; state_region: string | null;
  postal_code: string; country_code: string; items_json: string; item_subtotal_minor: number;
  currency: string; status: "new" | "reviewing" | "replied" | "closed";
  support_email_status: string; shipping_minor: number | null; final_total_minor: number | null; payment_link_url: string | null; payment_status: "unpaid" | "creating_link" | "link_created" | "paid"; paid_at: string | null; payment_confirmation_email_status: string; shipping_email_status: string; tracking_number: string | null; tracking_url: string | null; created_at: string;
};
const queues = ["new", "reviewing", "replied", "closed"] as const;
const money = (minor: number) => `${new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(minor / 100)} USD`;

export default function AdminEnquiriesPage() {
  const [token, setToken] = useState("");
  const [status, setStatus] = useState<(typeof queues)[number]>("new");
  const [enquiries, setEnquiries] = useState<Enquiry[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [shippingById, setShippingById] = useState<Record<string, string>>({});
  const [paymentBusy, setPaymentBusy] = useState("");
  const [paymentLinks, setPaymentLinks] = useState<Record<string, string>>({});
  const [manualLinkById, setManualLinkById] = useState<Record<string, string>>({});
  const [trackingNumberById, setTrackingNumberById] = useState<Record<string, string>>({});
  const [trackingUrlById, setTrackingUrlById] = useState<Record<string, string>>({});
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
  const deleteEnquiry = async (enquiry: Enquiry) => {
    if (enquiry.payment_status !== "unpaid" || enquiry.payment_link_url) {
      setError("Remove the unpaid saved payment link first. Paid enquiries cannot be deleted.");
      return;
    }
    if (!window.confirm("Permanently delete enquiry " + enquiry.id + "? This cannot be undone.")) return;
    setError("");
    try {
      const response = await fetch("/api/admin/enquiries", { method: "DELETE", headers: {
        "Content-Type": "application/json", "x-admin-review-token": token,
      }, body: JSON.stringify({ id: enquiry.id }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not delete enquiry.");
      setEnquiries(current => current.filter(item => item.id !== enquiry.id));
    } catch (e) { setError(e instanceof Error ? e.message : "Could not delete enquiry."); }
  };
  const removePaymentLink = async (enquiry: Enquiry) => {
    if (!window.confirm("Remove this payment link from the Maison Évrand enquiry? This does NOT cancel or deactivate the link in Razorpay. Cancel it separately in Razorpay if it should no longer be payable.")) return;
    setPaymentBusy(enquiry.id); setError("");
    try {
      const response = await fetch("/api/admin/enquiries", { method: "PATCH", headers: {
        "Content-Type": "application/json", "x-admin-review-token": token,
      }, body: JSON.stringify({ id: enquiry.id, action: "remove_payment_link" }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not remove payment link.");
      setManualLinkById(current => ({ ...current, [enquiry.id]: "" }));
      setShippingById(current => ({ ...current, [enquiry.id]: "" }));
      await load(status);
    } catch (e) { setError(e instanceof Error ? e.message : "Could not remove payment link."); }
    finally { setPaymentBusy(""); }
  };
  const saveManualPaymentLink = async (enquiry: Enquiry) => {
    const raw = shippingById[enquiry.id] ?? "";
    const link = manualLinkById[enquiry.id] ?? "";
    if (!/^\d+(\.\d{1,2})?$/.test(raw)) { setError("Enter verified shipping in USD, for example 18.50."); return; }
    if (!link.trim()) { setError("Paste the payment link you created in Razorpay."); return; }
    setPaymentBusy(enquiry.id); setError("");
    try {
      const response = await fetch("/api/admin/enquiries", { method: "POST", headers: {
        "Content-Type": "application/json", "x-admin-review-token": token,
      }, body: JSON.stringify({ id: enquiry.id, shipping_minor: Math.round(Number(raw) * 100), payment_link_url: link }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not save payment link.");
      setPaymentLinks(current => ({ ...current, [enquiry.id]: data.payment_url }));
      await load(status);
    } catch (e) { setError(e instanceof Error ? e.message : "Could not save payment link."); }
    finally { setPaymentBusy(""); }
  };
  const saveTracking = async (enquiry: Enquiry) => {
    const tracking_number = (trackingNumberById[enquiry.id] ?? enquiry.tracking_number ?? "").trim();
    const tracking_url = (trackingUrlById[enquiry.id] ?? enquiry.tracking_url ?? "").trim();
    if (!tracking_number || !/^https:\/\//i.test(tracking_url)) { setError("Enter a tracking number and secure HTTPS tracking URL."); return; }
    setPaymentBusy(enquiry.id); setError("");
    try {
      const response = await fetch("/api/admin/enquiries", { method: "PATCH", headers: {
        "Content-Type": "application/json", "x-admin-review-token": token,
      }, body: JSON.stringify({ id: enquiry.id, action: "set_tracking", tracking_number, tracking_url }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not save tracking.");
      await load(status);
      if (!data.email_sent) setError("Tracking saved. Shipment email was not sent: " + (data.email_status || "check email configuration") + ". You can retry after correcting the issue.");
    } catch (e) { setError(e instanceof Error ? e.message : "Could not save tracking."); }
    finally { setPaymentBusy(""); }
  };
  const retryEmail = async (enquiry: Enquiry, action: "retry_payment_confirmation_email" | "retry_shipping_email") => {
    setPaymentBusy(enquiry.id); setError("");
    try {
      const response = await fetch("/api/admin/enquiries", { method: "PATCH", headers: {
        "Content-Type": "application/json", "x-admin-review-token": token,
      }, body: JSON.stringify({ id: enquiry.id, action }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Email retry failed.");
      await load(status);
    } catch (e) { setError(e instanceof Error ? e.message : "Email retry failed."); }
    finally { setPaymentBusy(""); }
  };
  const sendPaymentLinkByEmail = (enquiry: Enquiry) => {
    if (!enquiry.payment_link_url || enquiry.payment_status !== "link_created") {
      setError("Save the verified Razorpay payment link before preparing the customer email.");
      return;
    }
    const shipping = enquiry.shipping_minor ?? 0;
    const total = enquiry.final_total_minor ?? (enquiry.item_subtotal_minor + shipping);
    let requestedItems: Array<{ name: string; size: string; colour: string; quantity: number }> = [];
    try { requestedItems = JSON.parse(enquiry.items_json); } catch {}
    const itemLines = requestedItems.map(item =>
      `• ${item.name} — Size: ${item.size} — Colour: ${item.colour} — Quantity: ${item.quantity}`
    );
    const subject = "Your Maison Évrand payment details | " + enquiry.id;
    const body = [
      "Dear " + enquiry.customer_name + ",",
      "",
      "Thank you for your interest in Maison Évrand.",
      "We have reviewed your enquiry and verified the product availability and shipping details for the items listed below.",
      "",
      "ORDER SUMMARY",
      ...itemLines,
      "",
      "Items subtotal: " + money(enquiry.item_subtotal_minor),
      "Shipping: " + money(shipping),
      "Order total: " + money(total),
      "",
      "The total above excludes any import duties or taxes that may be charged separately by your local authorities, where applicable.",
      "",
      "PAYMENT",
      "To proceed, please complete your payment using the following Razorpay payment link:",
      enquiry.payment_link_url,
      "",
      "After your payment has been completed and verified, we will confirm receipt and share the next update on your order.",
      "",
      "NEED HELP?",
      "If you have any questions, please contact our customer support team at maison.evrand.support@gmail.com.",
      "",
      "EMAIL DELIVERY",
      "If this message is not visible in your inbox, please check your Spam or Junk folder. To help ensure you receive future order updates, you may add our email address to your contacts.",
      "",
      "Kind regards,",
      "Customer Support",
      "Maison Évrand"
    ].join("\n");
    const gmailUrl = "https://mail.google.com/mail/?view=cm&fs=1&to=" +
      encodeURIComponent(enquiry.customer_email) + "&su=" + encodeURIComponent(subject) +
      "&body=" + encodeURIComponent(body);
    window.open(gmailUrl, "_blank", "noopener,noreferrer");
  };
  const markPaymentReceived = async (enquiry: Enquiry) => {
    if (!window.confirm("Have you verified this payment as successful in Razorpay?")) return;
    setPaymentBusy(enquiry.id); setError("");
    try {
      const response = await fetch("/api/admin/enquiries", { method: "PATCH", headers: {
        "Content-Type": "application/json", "x-admin-review-token": token,
      }, body: JSON.stringify({ id: enquiry.id, action: "mark_paid" }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not record payment.");
      await load(status);
      if (!data.email_sent) setError("Payment recorded, but the confirmation email was not sent: " + (data.email_status || "check Resend configuration") + ". You can retry the email from this enquiry.");
    } catch (e) { setError(e instanceof Error ? e.message : "Could not record payment."); }
    finally { setPaymentBusy(""); }
  };
  return <main className="min-h-screen bg-[#F3EFE7] text-[#22221F]">
    <StoreHeader />
    <section className="mx-auto max-w-5xl px-6 py-14">
      <p className="text-[9px] tracking-[0.25em] text-[#927b5e]">PRIVATE ADMINISTRATION</p>
      <h1 className="mt-3 font-serif text-4xl">Customer enquiries.</h1>
      <p className="mt-4 max-w-2xl text-sm leading-7 text-[#716b61]">Review each request, confirm supplier availability and delivery costs, create the payment link manually in Razorpay, then paste it here. Record payment only after verifying it in Razorpay.</p>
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
          let items: Array<{name:string;size:string;colour:string;quantity:number;unitPriceMinor?:number}> = [];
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
              {items.map((item, i) => <p key={i} className="mt-2 text-sm">{item.name} · {item.size} · {item.colour} · Qty {item.quantity} · {money(item.unitPriceMinor ?? 0)} each · Line {money((item.unitPriceMinor ?? 0) * item.quantity)}</p>)}
              <div className="mt-4 grid grid-cols-[minmax(0,1fr)_9rem] items-start gap-3 font-serif text-xl"><span>Items subtotal (excl. tax)</span><span className="whitespace-nowrap text-right font-sans text-sm font-semibold tabular-nums">{money(enquiry.item_subtotal_minor)}</span></div>
              <p className="mt-2 text-xs text-[#716b61]">Payment confirmation email: {enquiry.payment_confirmation_email_status || "pending"}</p>
              <p className="mt-2 text-xs uppercase tracking-wider">Payment: {enquiry.payment_status}{enquiry.paid_at ? " · paid " + new Date(enquiry.paid_at.replace(" ", "T") + "Z").toLocaleString() : ""}</p>
              <div className="mt-2 grid grid-cols-[minmax(0,1fr)_9rem] items-start gap-3 text-sm"><span>Shipping</span><span className="text-right font-sans text-sm font-semibold tabular-nums">{enquiry.shipping_minor !== null ? money(enquiry.shipping_minor) : "Pending verification"}</span></div>
              <div className="mt-1 grid grid-cols-[minmax(0,1fr)_9rem] items-start gap-3 text-sm"><span>Taxes & duties</span><span className="text-right">Excluded; if applicable</span></div>
              {enquiry.shipping_minor !== null && <div className="mt-2 grid grid-cols-[minmax(0,1fr)_9rem] items-start gap-3 text-sm"><span>Order total (excl. tax)</span><strong className="whitespace-nowrap text-right font-sans text-sm font-semibold tabular-nums">{money(enquiry.item_subtotal_minor + enquiry.shipping_minor)}</strong></div>}
              {enquiry.payment_link_url && <p className="mt-3 break-all text-sm">Payment link: <a className="underline" href={enquiry.payment_link_url} target="_blank" rel="noreferrer">{enquiry.payment_link_url}</a></p>}
              {enquiry.payment_status === "unpaid" && <div className="mt-5 grid gap-3 border-t border-[#C4AD89] pt-4 sm:grid-cols-2">
                <label className="text-xs tracking-wider">VERIFIED SHIPPING (USD)
                  <input inputMode="decimal" placeholder="e.g. 18.50" value={shippingById[enquiry.id] ?? ""} onChange={e => setShippingById(current => ({ ...current, [enquiry.id]: e.target.value }))}
                    className="mt-2 block w-full border border-[#C4AD89] bg-transparent px-3 py-2 text-sm tracking-normal" />
                </label>
                <label className="text-xs tracking-wider sm:col-span-2">RAZORPAY PAYMENT LINK (CREATE IT IN RAZORPAY FIRST)
                  <input type="url" placeholder="https://rzp.io/i/..." value={manualLinkById[enquiry.id] ?? ""} onChange={e => setManualLinkById(current => ({ ...current, [enquiry.id]: e.target.value }))}
                    className="mt-2 block w-full border border-[#C4AD89] bg-transparent px-3 py-2 text-sm tracking-normal" />
                </label>
                <button type="button" disabled={paymentBusy === enquiry.id} onClick={() => saveManualPaymentLink(enquiry)}
                  className="justify-self-start border border-[#22221F] bg-[#22221F] px-4 py-3 text-xs text-[#F3EFE7] disabled:opacity-50">{paymentBusy === enquiry.id ? "SAVING…" : "SAVE PAYMENT LINK"}</button>
              </div>}
              {enquiry.payment_status === "paid" && <div className="mt-5 grid gap-3 border-t border-[#C4AD89] pt-4 sm:grid-cols-2">
                <p className="text-xs uppercase tracking-wider sm:col-span-2">FULFILMENT & TRACKING</p>
                <p className="text-xs text-[#716b61]">Payment email: {enquiry.payment_confirmation_email_status} · Shipment email: {enquiry.shipping_email_status}</p>
                <div className="flex flex-wrap gap-2">
                  {enquiry.payment_confirmation_email_status !== "sent" && <button type="button" disabled={paymentBusy === enquiry.id} onClick={() => retryEmail(enquiry, "retry_payment_confirmation_email")} className="border border-[#C4AD89] px-3 py-2 text-xs disabled:opacity-50">RETRY PAYMENT EMAIL</button>}
                  {enquiry.shipping_email_status === "failed" && <button type="button" disabled={paymentBusy === enquiry.id} onClick={() => retryEmail(enquiry, "retry_shipping_email")} className="border border-[#C4AD89] px-3 py-2 text-xs disabled:opacity-50">RETRY TRACKING EMAIL</button>}
                </div>
                <label className="text-xs tracking-wider">TRACKING NUMBER
                  <input value={trackingNumberById[enquiry.id] ?? enquiry.tracking_number ?? ""} onChange={e => setTrackingNumberById(current => ({ ...current, [enquiry.id]: e.target.value }))} className="mt-2 block w-full border border-[#C4AD89] bg-transparent px-3 py-2 text-sm tracking-normal" placeholder="Carrier tracking number" />
                </label>
                <label className="text-xs tracking-wider">SECURE TRACKING URL
                  <input type="url" value={trackingUrlById[enquiry.id] ?? enquiry.tracking_url ?? ""} onChange={e => setTrackingUrlById(current => ({ ...current, [enquiry.id]: e.target.value }))} className="mt-2 block w-full border border-[#C4AD89] bg-transparent px-3 py-2 text-sm tracking-normal" placeholder="https://carrier.example/track/..." />
                </label>
                <button type="button" disabled={paymentBusy === enquiry.id} onClick={() => saveTracking(enquiry)} className="justify-self-start border border-[#22221F] bg-[#22221F] px-4 py-3 text-xs text-[#F3EFE7] disabled:opacity-50">{paymentBusy === enquiry.id ? "SAVING…" : "SAVE TRACKING & EMAIL CUSTOMER"}</button>
              </div>}
              {enquiry.payment_status === "link_created" && <div className="mt-4 flex flex-wrap gap-2">
                <button type="button" onClick={() => sendPaymentLinkByEmail(enquiry)}
                  className="border border-[#22221F] bg-[#22221F] px-4 py-3 text-xs text-[#F3EFE7]">OPEN PAYMENT EMAIL IN GMAIL</button>
                <button type="button" disabled={paymentBusy === enquiry.id} onClick={() => markPaymentReceived(enquiry)}
                  className="border border-[#22221F] px-4 py-3 text-xs disabled:opacity-50">{paymentBusy === enquiry.id ? "SAVING…" : "MARK PAYMENT RECEIVED (VERIFY IN RAZORPAY)"}</button>
                <button type="button" disabled={paymentBusy === enquiry.id} onClick={() => removePaymentLink(enquiry)}
                  className="border border-red-800/50 px-4 py-3 text-xs text-red-900 disabled:opacity-50">REMOVE SAVED PAYMENT LINK</button>
              </div>}
            </div>
            <div className="mt-5 flex flex-wrap gap-2">
              {queues.filter(q => q !== status).map(q => <button key={q} type="button" onClick={() => updateStatus(enquiry.id, q)}
                className="border border-[#C4AD89] px-3 py-2 text-xs">MARK {q.toUpperCase()}</button>)}
              <a href={"https://mail.google.com/mail/?view=cm&fs=1&to=" + encodeURIComponent(enquiry.customer_email) + "&su=" + encodeURIComponent("Maison Évrand — your product enquiry " + enquiry.id)}
                target="_blank" rel="noreferrer" className="border border-[#22221F] px-3 py-2 text-xs">REPLY IN GMAIL</a>
              {enquiry.payment_status !== "paid" && <button type="button" disabled={enquiry.payment_status !== "unpaid" || !!enquiry.payment_link_url} onClick={() => deleteEnquiry(enquiry)}
                title={enquiry.payment_link_url ? "Remove the saved payment link first" : "Permanently delete this unpaid enquiry"}
                className="border border-red-800/50 px-3 py-2 text-xs text-red-900 disabled:cursor-not-allowed disabled:opacity-40">DELETE ENQUIRY{enquiry.payment_link_url ? " (REMOVE LINK FIRST)" : ""}</button>}
            </div>
          </article>;
        })}
      </div>
      <p className="mt-10 border-t border-[#C4AD89] pt-5 text-xs leading-6 text-[#716b61]">Keep customer information private. Verify supplier stock, product specifications, shipping, taxes and duties before sending a final price or payment instructions.</p>
    </section>
  </main>;
}
