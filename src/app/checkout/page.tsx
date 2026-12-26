"use client";

import Link from "next/link";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { CartLine, products } from "@/lib/store";
import CurrencyPrice from "@/components/CurrencyPrice";
import StoreHeader from "@/components/StoreHeader";

const BAG_KEY = "maison-evrand-enquiry-bag";

const COLOURS = ["Black", "Midnight Navy", "Charcoal"];
function normaliseBag(value: unknown): CartLine[] {
  if (!Array.isArray(value)) return [];
  const merged = new Map<string, CartLine>();
  for (const raw of value) {
    if (!raw || typeof raw !== "object") continue;
    const line = raw as Partial<CartLine>;
    const product = products.find(item => item.id === line.productId);
    if (!product || typeof line.size !== "string" || !product.sizes.includes(line.size) ||
        typeof line.colour !== "string" || !COLOURS.includes(line.colour)) continue;
    const quantity = Number(line.quantity);
    if (!Number.isInteger(quantity) || quantity < 1) continue;
    const key = [product.id, line.size, line.colour].join("|");
    const previous = merged.get(key);
    merged.set(key, { productId: product.id, size: line.size, colour: line.colour, quantity: Math.min(10, (previous?.quantity || 0) + quantity) });
  }
  return Array.from(merged.values());
}
const COUNTRIES = [
  ["US", "United States"], ["GB", "United Kingdom"], ["CH", "Switzerland"], ["NO", "Norway"], ["IS", "Iceland"], ["AT", "Austria"], ["BE", "Belgium"], ["BG", "Bulgaria"],
  ["HR", "Croatia"], ["CY", "Cyprus"], ["CZ", "Czechia"], ["DK", "Denmark"], ["EE", "Estonia"], ["FI", "Finland"], ["FR", "France"], ["DE", "Germany"],
  ["GR", "Greece"], ["HU", "Hungary"], ["IE", "Ireland"], ["IT", "Italy"], ["LV", "Latvia"], ["LT", "Lithuania"], ["LU", "Luxembourg"], ["MT", "Malta"],
  ["NL", "Netherlands"], ["PL", "Poland"], ["PT", "Portugal"], ["RO", "Romania"], ["SK", "Slovakia"], ["SI", "Slovenia"], ["ES", "Spain"], ["SE", "Sweden"],
] as const;

type Customer = { name: string; email: string; phone: string; address1: string; address2: string; city: string; region: string; postal: string; country: string };
const initialCustomer: Customer = { name: "", email: "", phone: "", address1: "", address2: "", city: "", region: "", postal: "", country: "US" };

export default function CheckoutPage() {
  const [lines, setLines] = useState<CartLine[]>([]);
  const [ready, setReady] = useState(false);
  const [customer, setCustomer] = useState<Customer>(initialCustomer);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submittedReference, setSubmittedReference] = useState("");
  const [paymentStatus, setPaymentStatus] = useState<"idle" | "checking" | "available" | "paid">("idle");
  const [paymentUrl, setPaymentUrl] = useState("");
  const [paymentTotal, setPaymentTotal] = useState<number | null>(null);
  const [paymentError, setPaymentError] = useState("");

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(BAG_KEY) || "[]");
      const clean = normaliseBag(saved);
      setLines(clean);
      if (JSON.stringify(saved) !== JSON.stringify(clean)) localStorage.setItem(BAG_KEY, JSON.stringify(clean));
    } catch { setLines([]); }
    setReady(true);
  }, []);

  const enriched = useMemo(
    () => lines.map(line => ({ ...line, product: products.find(p => p.id === line.productId) })).filter(line => line.product),
    [lines]
  );
  const total = enriched.reduce((sum, line) => sum + (line.product?.price || 0) * line.quantity, 0);
  const update = (field: keyof Customer, value: string) => setCustomer(current => ({ ...current, [field]: value }));

  const checkPayment = async () => {
    if (!submittedReference || !customer.email.trim()) {
      setPaymentError("Enter the same email address used for your enquiry.");
      return;
    }
    setPaymentStatus("checking");
    setPaymentError("");
    try {
      const response = await fetch("/api/enquiry-payment", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Accept": "application/json" },
        cache: "no-store",
        body: JSON.stringify({ reference: submittedReference, email: customer.email }),
      });
      const data = await response.json();
      if (!response.ok || data.ok !== true) throw new Error(data.error || "Payment status could not be checked.");
      if (data.payment_status === "paid") {
        setPaymentStatus("paid");
        setPaymentUrl("");
      } else if (data.payment_status === "link_created" && typeof data.payment_url === "string") {
        setPaymentStatus("available");
        setPaymentUrl(data.payment_url);
        setPaymentTotal(Number.isSafeInteger(data.final_total_minor) ? data.final_total_minor : null);
      } else {
        setPaymentStatus("idle");
        setPaymentError("Your order is still being reviewed. Secure payment will appear here after product availability and delivery charges are confirmed.");
      }
    } catch (e) {
      setPaymentStatus("idle");
      setPaymentError(e instanceof Error ? e.message : "Payment status could not be checked. Please try again.");
    }
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting || submittedReference) return;
    setError("");
    if (!enriched.length) { setError("Your shopping bag is empty."); return; }
    setSubmitting(true);
    try {
      const response = await fetch("/api/enquiries", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Accept": "application/json" },
        cache: "no-store",
        body: JSON.stringify({
          customer,
          items: enriched.map(line => ({
            productId: line.productId, size: line.size, colour: line.colour, quantity: line.quantity,
          })),
        }),
      });

      // Read the body as text first: Cloudflare/Pages can return an HTML
      // error page for routing or deployment failures, which is not JSON.
      const responseText = await response.text();
      let data: { ok?: boolean; error?: string; enquiry_reference?: string } = {};
      try {
        data = responseText ? JSON.parse(responseText) : {};
      } catch {
        const isHtml = /<!doctype html|<html[\\s>]/i.test(responseText);
        if (isHtml) {
          throw new Error(
            `The enquiry service returned a webpage instead of a response (HTTP ${response.status}). Please refresh and try again. If this continues, contact maison.evrand.support@gmail.com.`
          );
        }
        throw new Error("The enquiry service returned an unreadable response. Please try again.");
      }
      if (!response.ok || data.ok !== true) {
        throw new Error(data.error || `We could not submit your enquiry (HTTP ${response.status}). Please try again.`);
      }
      setSubmittedReference(data.enquiry_reference || "");
    } catch (e) {
      setError(e instanceof Error ? e.message : "We could not submit your enquiry. Please email maison.evrand.support@gmail.com.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="min-h-screen bg-[#F3EFE7] text-[#22221F]">
      <StoreHeader />
      <section className="mx-auto max-w-6xl px-6 py-14 md:py-20">
        <p className="text-[9px] tracking-[0.25em] text-[#C4AD89]">MAISON ÉVRAND / ORDER ENQUIRY</p>
        <h1 className="mt-4 font-serif text-5xl md:text-6xl">Your enquiry.</h1>
        <p className="mt-5 max-w-2xl text-sm leading-7 text-[#22221F]/70">Before payment, we personally verify the selected product, size, colour, supplier availability and delivery cost for your destination. No payment is taken at this stage.</p>
        {!ready ? <p className="mt-10 text-sm">Loading your selection…</p> : !enriched.length ? (
          <div className="mt-10 border-y border-[#C4AD89] py-10">
            <p className="text-sm">Your shopping bag is empty.</p>
            <Link href="/#collection" className="mt-5 inline-block underline underline-offset-4">Return to the collection</Link>
          </div>
        ) : (
          <div className="mt-10 grid gap-12 lg:grid-cols-[1fr_360px]">
            <form onSubmit={submit} className="space-y-7">
              {submittedReference && <div role="status" className="border border-[#C4AD89] bg-[#EAE3D8] p-5 text-sm leading-7"><p className="font-medium">Your enquiry has been saved.</p><p>Reference: <strong>{submittedReference}</strong></p><p>We’ll verify product availability and shipping charges. No payment has been taken yet. Use the Payment Details section below to check when your secure payment is ready.</p></div>}
              <section>
                <h2 className="font-serif text-2xl">Contact details</h2>
                <div className="mt-5 grid gap-5 sm:grid-cols-2">
                  <label className="text-[10px] tracking-[0.12em]">FULL NAME<input required autoComplete="name" maxLength={100} value={customer.name} onChange={e => update("name", e.target.value)} className="mt-2 w-full border-b border-[#C4AD89] bg-transparent py-3 text-sm normal-case tracking-normal outline-none" /></label>
                  <label className="text-[10px] tracking-[0.12em]">EMAIL ADDRESS<input required type="email" autoComplete="email" maxLength={254} value={customer.email} onChange={e => update("email", e.target.value)} className="mt-2 w-full border-b border-[#C4AD89] bg-transparent py-3 text-sm normal-case tracking-normal outline-none" /></label>
                  <label className="text-[10px] tracking-[0.12em] sm:col-span-2">PHONE NUMBER<input required type="tel" autoComplete="tel" maxLength={30} value={customer.phone} onChange={e => update("phone", e.target.value)} className="mt-2 w-full border-b border-[#C4AD89] bg-transparent py-3 text-sm normal-case tracking-normal outline-none" /></label>
                </div>
              </section>
              <section className="border-t border-[#C4AD89] pt-7">
                <h2 className="font-serif text-2xl">Delivery destination</h2>
                <div className="mt-5 grid gap-5 sm:grid-cols-2">
                  <label className="text-[10px] tracking-[0.12em] sm:col-span-2">COUNTRY<select required autoComplete="country" value={customer.country} onChange={e => update("country", e.target.value)} className="mt-2 w-full border-b border-[#C4AD89] bg-transparent py-3 text-sm normal-case tracking-normal outline-none">{COUNTRIES.map(([code, name]) => <option key={code} value={code}>{name}</option>)}</select></label>
                  <label className="text-[10px] tracking-[0.12em] sm:col-span-2">ADDRESS LINE 1<input required autoComplete="address-line1" maxLength={150} value={customer.address1} onChange={e => update("address1", e.target.value)} className="mt-2 w-full border-b border-[#C4AD89] bg-transparent py-3 text-sm normal-case tracking-normal outline-none" /></label>
                  <label className="text-[10px] tracking-[0.12em] sm:col-span-2">ADDRESS LINE 2 (OPTIONAL)<input autoComplete="address-line2" maxLength={150} value={customer.address2} onChange={e => update("address2", e.target.value)} className="mt-2 w-full border-b border-[#C4AD89] bg-transparent py-3 text-sm normal-case tracking-normal outline-none" /></label>
                  <label className="text-[10px] tracking-[0.12em]">CITY<input required autoComplete="address-level2" maxLength={100} value={customer.city} onChange={e => update("city", e.target.value)} className="mt-2 w-full border-b border-[#C4AD89] bg-transparent py-3 text-sm normal-case tracking-normal outline-none" /></label>
                  <label className="text-[10px] tracking-[0.12em]">STATE / REGION<input autoComplete="address-level1" maxLength={100} value={customer.region} onChange={e => update("region", e.target.value)} className="mt-2 w-full border-b border-[#C4AD89] bg-transparent py-3 text-sm normal-case tracking-normal outline-none" /></label>
                  <label className="text-[10px] tracking-[0.12em] sm:col-span-2">POSTAL / ZIP CODE<input required autoComplete="postal-code" maxLength={30} value={customer.postal} onChange={e => update("postal", e.target.value)} className="mt-2 w-full border-b border-[#C4AD89] bg-transparent py-3 text-sm normal-case tracking-normal outline-none" /></label>
                </div>
              </section>
              <section className="border-t border-[#C4AD89] pt-7" aria-labelledby="payment-details-heading">
                <h2 id="payment-details-heading" className="font-serif text-2xl">Payment Details</h2>
                <div className="mt-5 border border-[#C4AD89] p-5">
                  <p className="text-sm font-medium">Secure payment with Razorpay</p>
                  <p className="mt-2 text-xs leading-6 text-[#22221F]/65">Secure payment is processed by Razorpay. Your confirmed product and shipping charges will be shown before you pay. Depending on your delivery country, additional import duties or local taxes may apply and may be collected by customs or local authorities. If we become aware of any applicable additional charges, we will notify you by email.</p>
                  {submittedReference ? <>
                    <button type="button" onClick={checkPayment} disabled={paymentStatus === "checking"} className="mt-5 bg-[#22221F] px-6 py-3 text-[9px] tracking-[0.18em] text-[#F3EFE7] disabled:opacity-50">{paymentStatus === "checking" ? "CHECKING…" : "CHECK PAYMENT STATUS"}</button>
                    {paymentError && <p role="status" className="mt-3 text-xs leading-6">{paymentError}</p>}
                    {paymentStatus === "available" && paymentUrl && <div className="mt-4 border-t border-[#C4AD89] pt-4"><p className="text-sm">Your verified total: <strong>{paymentTotal !== null ? (paymentTotal / 100).toLocaleString("en-US", { style: "currency", currency: "USD" }) : "See secure Razorpay checkout"}</strong></p><a href={paymentUrl} target="_blank" rel="noopener noreferrer" className="mt-4 inline-block bg-[#22221F] px-6 py-4 text-[9px] tracking-[0.18em] text-[#F3EFE7]">PAY SECURELY WITH RAZORPAY</a></div>}
                    {paymentStatus === "paid" && <p className="mt-4 text-sm font-medium">Payment is recorded for this enquiry. Thank you.</p>}
                  </> : <p className="mt-4 text-xs text-[#22221F]/55">Submit your order enquiry first. No payment will be taken when you submit it.</p>}
                </div>
              </section>
              <div className="border-t border-[#C4AD89] pt-6">
                <p className="text-xs leading-6 text-[#22221F]/65">Submitting this enquiry does not charge your card or confirm an order. We will verify product availability and delivery charges. Once approved, return to Payment Details and check for your secure Razorpay payment link.</p>
                <p className="mt-3 text-xs leading-6 text-[#22221F]/65">Your verified payment total will include the confirmed product and shipping charges. No payment is requested before our review is complete.</p>
                {error && <p role="alert" className="mt-4 border border-red-800/30 bg-red-50/60 p-4 text-sm text-red-900">{error}</p>}
                <button type="submit" disabled={submitting || Boolean(submittedReference)} className="mt-6 w-full bg-[#22221F] px-7 py-5 text-center text-[9px] tracking-[0.2em] text-[#F3EFE7] transition hover:bg-[#C4AD89] hover:text-[#22221F] disabled:cursor-not-allowed disabled:opacity-50">{submitting ? "SUBMITTING ENQUIRY…" : submittedReference ? "ENQUIRY SUBMITTED" : "SUBMIT ORDER ENQUIRY"}</button>
              </div>
            </form>
            <aside className="h-fit border border-[#C4AD89] p-6">
              <h2 className="font-serif text-2xl">Enquiry summary</h2>
              <div className="mt-6 space-y-5">{enriched.map((line, index) => <div key={`${line.productId}-${index}`} className="flex justify-between gap-4 border-b border-[#C4AD89]/60 pb-4 text-sm"><div className="flex min-w-0 items-start gap-3"><img src={line.product!.colourImages[line.colour as "Black" | "Midnight Navy" | "Charcoal"] || line.product!.image} alt={`${line.product!.name} in ${line.colour}`} onError={(event) => { event.currentTarget.onerror = null; event.currentTarget.src = line.product!.image; }} className="h-16 w-12 shrink-0 bg-[#F3EFE7] object-cover" /><div className="min-w-0"><p>{line.product!.name}</p><p className="mt-1 text-xs text-[#22221F]/60">{line.size} · {line.colour} · Qty {line.quantity}</p></div></div><span className="whitespace-nowrap tabular-nums"><CurrencyPrice amount={line.product!.price * line.quantity} /></span></div>)}</div>
              <div className="mt-6 grid grid-cols-[minmax(0,1fr)_9rem] items-start gap-3 font-serif text-xl"><span>Items subtotal (excl. tax)</span><span className="whitespace-nowrap text-right font-sans text-sm font-semibold tabular-nums"><CurrencyPrice amount={total} /></span></div>
              <div className="mt-4 grid grid-cols-[minmax(0,1fr)_9rem] items-start gap-3 text-sm"><span>Shipping</span><span className="text-right">To be confirmed</span></div>
              <div className="mt-2 grid grid-cols-[minmax(0,1fr)_9rem] items-start gap-3 text-sm"><span>Taxes & duties</span><span className="text-right">Excluded; if applicable</span></div>
              <p className="mt-4 text-xs leading-6 text-[#22221F]/60">All displayed local amounts are approximate conversions from our fixed USD prices. This is the fixed product subtotal only. We will confirm shipping and any applicable taxes or duties for your destination before requesting payment. No extra amount is added until verified.</p>
              <Link href="/bag" className="mt-6 inline-block text-[9px] tracking-[0.15em] underline underline-offset-4">EDIT SHOPPING BAG</Link>
            </aside>
          </div>
        )}
        <div className="mt-16 flex flex-wrap gap-x-6 gap-y-3 border-t border-[#C4AD89] pt-6 text-[10px] tracking-[0.12em]">
          <Link href="/policies/shipping" className="underline underline-offset-4">SHIPPING</Link>
          <Link href="/policies/returns" className="underline underline-offset-4">RETURNS</Link>
          <Link href="/policies/privacy" className="underline underline-offset-4">PRIVACY</Link>
          <Link href="/policies/terms" className="underline underline-offset-4">TERMS</Link>
        </div>
      </section>
    </main>
  );
}
