"use client";

import Link from "next/link";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { CartLine, money, products } from "@/lib/store";
import StoreHeader from "@/components/StoreHeader";

const BAG_KEY = "maison-evrand-enquiry-bag";
const PENDING_PAYMENT_KEY = "maison-evrand-pending-payment";
const COUNTRIES = [
  ["US", "United States"], ["GB", "United Kingdom"], ["CH", "Switzerland"], ["NO", "Norway"], ["IS", "Iceland"], ["AT", "Austria"], ["BE", "Belgium"], ["BG", "Bulgaria"],
  ["HR", "Croatia"], ["CY", "Cyprus"], ["CZ", "Czechia"], ["DK", "Denmark"],
  ["EE", "Estonia"], ["FI", "Finland"], ["FR", "France"], ["DE", "Germany"],
  ["GR", "Greece"], ["HU", "Hungary"], ["IE", "Ireland"], ["IT", "Italy"],
  ["LV", "Latvia"], ["LT", "Lithuania"], ["LU", "Luxembourg"], ["MT", "Malta"],
  ["NL", "Netherlands"], ["PL", "Poland"], ["PT", "Portugal"], ["RO", "Romania"],
  ["SK", "Slovakia"], ["SI", "Slovenia"], ["ES", "Spain"], ["SE", "Sweden"],
] as const;

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void };
  }
}

type Customer = { name: string; email: string; phone: string; address1: string; address2: string; city: string; region: string; postal: string; country: string };
const initialCustomer: Customer = { name: "", email: "", phone: "", address1: "", address2: "", city: "", region: "", postal: "", country: "US" };

export default function CheckoutPage() {
  const [lines, setLines] = useState<CartLine[]>([]);
  const [ready, setReady] = useState(false);
  const [scriptReady, setScriptReady] = useState(false);
  const [customer, setCustomer] = useState<Customer>(initialCustomer);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [paymentPending, setPaymentPending] = useState(false);
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(BAG_KEY) || "[]");
      if (Array.isArray(saved)) setLines(saved);
    } catch { setLines([]); }
    setReady(true);
    const pendingPayment = sessionStorage.getItem(PENDING_PAYMENT_KEY);
    if (pendingPayment) {
      setPaymentPending(true);
      fetch("/api/verify-payment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: pendingPayment,
      }).then(async response => {
        const result = await response.json();
        if (!response.ok || !result.ok) throw new Error(result.error || "Payment verification is still pending.");
        sessionStorage.removeItem(PENDING_PAYMENT_KEY);
        localStorage.removeItem(BAG_KEY);
        window.dispatchEvent(new Event("maison-bag-updated"));
        setConfirmation(result.order_reference || "");
        setPaymentPending(false);
      }).catch(recoveryError => {
        setError(recoveryError instanceof Error ? recoveryError.message : "Your payment is awaiting verification. Do not pay again; contact customer support.");
      });
    }
    if (window.Razorpay) { setScriptReady(true); return; }
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => setScriptReady(true);
    script.onerror = () => setError("Secure payment could not load. Please refresh the page or contact support.");
    document.body.appendChild(script);
    return () => { script.onload = null; script.onerror = null; };
  }, []);

  const enriched = useMemo(
    () => lines.map(line => ({ ...line, product: products.find(p => p.id === line.productId) })).filter(line => line.product),
    [lines]
  );
  const total = enriched.reduce((sum, line) => sum + (line.product?.price || 0) * line.quantity, 0);
  const update = (field: keyof Customer, value: string) => setCustomer(current => ({ ...current, [field]: value }));

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    if (paymentPending) { setError("A previous payment is awaiting verification. Do not pay again; contact maison.evrand.support@gmail.com."); return; }
    if (!enriched.length) { setError("Your shopping bag is empty."); return; }
    if (!scriptReady || !window.Razorpay) { setError("Secure payment is still loading. Please try again in a moment."); return; }
    setBusy(true);
    try {
      const response = await fetch("/api/create-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customer,
          items: enriched.map(line => ({ productId: line.productId, size: line.size, colour: line.colour, quantity: line.quantity })),
        }),
      });
      const order = await response.json();
      if (!response.ok || !order.ok) throw new Error(order.error || "We could not prepare your payment. Please try again.");
      const options = {
        key: order.key_id,
        amount: order.amount,
        currency: order.currency,
        name: "Maison Évrand",
        description: "Menswear order",
        order_id: order.order_id,
        prefill: { name: customer.name, email: customer.email, contact: customer.phone },
        notes: { delivery_country: customer.country },
        theme: { color: "#22221F" },
        modal: { ondismiss: () => setBusy(false) },
        handler: async (payment: { razorpay_payment_id: string; razorpay_order_id: string; razorpay_signature: string }) => {
          setError("");
          sessionStorage.setItem(PENDING_PAYMENT_KEY, JSON.stringify(payment));
          try {
            const verification = await fetch("/api/verify-payment", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(payment),
            });
            const result = await verification.json();
            if (!verification.ok || !result.ok) throw new Error(result.error || "Payment verification is pending. Please contact support before paying again.");
            sessionStorage.removeItem(PENDING_PAYMENT_KEY);
            localStorage.removeItem(BAG_KEY);
            window.dispatchEvent(new Event("maison-bag-updated"));
            setConfirmation(result.order_reference || order.order_id);
          } catch (verificationError) {
            setPaymentPending(true);
            setError(verificationError instanceof Error ? verificationError.message : "Payment verification is pending. Do not pay again; contact customer support.");
          } finally { setBusy(false); }
        },
      };
      const checkout = new window.Razorpay(options);
      checkout.open();
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "We could not start secure checkout. Please try again.");
      setBusy(false);
    }
  };

  if (confirmation) {
    return (
      <main className="min-h-screen bg-[#F3EFE7] text-[#22221F]"><StoreHeader />
        <section className="mx-auto max-w-2xl px-6 py-24 text-center">
          <p className="text-[9px] tracking-[0.25em] text-[#C4AD89]">PAYMENT CONFIRMED</p>
          <h1 className="mt-5 font-serif text-5xl">Thank you.</h1>
          <p className="mt-6 text-sm leading-8 text-[#22221F]/70">Your payment has been verified and your order has been recorded. Our team will review fulfilment availability and contact you with the next update.</p>
          <p className="mt-6 text-xs">Order reference: <span className="font-mono">{confirmation}</span></p>
          <p className="mt-4 text-xs text-[#22221F]/65">For help, contact maison.evrand.support@gmail.com.</p>
          <Link href="/" className="mt-9 inline-block bg-[#22221F] px-7 py-4 text-[9px] tracking-[0.18em] text-[#F3EFE7]">RETURN TO THE HOUSE</Link>
        </section>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#F3EFE7] text-[#22221F]">
      <StoreHeader />
      <section className="mx-auto max-w-6xl px-6 py-14 md:py-20">
        <p className="text-[9px] tracking-[0.25em] text-[#C4AD89]">MAISON ÉVRAND / SECURE CHECKOUT</p>
        <h1 className="mt-4 font-serif text-5xl md:text-6xl">Checkout.</h1>
        {!ready ? <p className="mt-10 text-sm">Loading your order…</p> : !enriched.length ? (
          <div className="mt-10 border-y border-[#C4AD89] py-10">
            <p className="text-sm">Your shopping bag is empty.</p>
            <Link href="/#collection" className="mt-5 inline-block underline underline-offset-4">Return to the collection</Link>
          </div>
        ) : (
          <div className="mt-10 grid gap-12 lg:grid-cols-[1fr_360px]">
            <form onSubmit={submit} className="space-y-7">
              <section>
                <h2 className="font-serif text-2xl">Contact details</h2>
                <div className="mt-5 grid gap-5 sm:grid-cols-2">
                  <label className="text-[10px] tracking-[0.12em]">FULL NAME<input required autoComplete="name" maxLength={100} value={customer.name} onChange={e => update("name", e.target.value)} className="mt-2 w-full border-b border-[#C4AD89] bg-transparent py-3 text-sm normal-case tracking-normal outline-none" /></label>
                  <label className="text-[10px] tracking-[0.12em]">EMAIL ADDRESS<input required type="email" autoComplete="email" maxLength={254} value={customer.email} onChange={e => update("email", e.target.value)} className="mt-2 w-full border-b border-[#C4AD89] bg-transparent py-3 text-sm normal-case tracking-normal outline-none" /></label>
                  <label className="text-[10px] tracking-[0.12em] sm:col-span-2">PHONE NUMBER<input required type="tel" autoComplete="tel" maxLength={30} value={customer.phone} onChange={e => update("phone", e.target.value)} placeholder="+1 555 000 0000" className="mt-2 w-full border-b border-[#C4AD89] bg-transparent py-3 text-sm normal-case tracking-normal outline-none" /></label>
                </div>
              </section>
              <section className="border-t border-[#C4AD89] pt-7">
                <h2 className="font-serif text-2xl">Delivery address</h2>
                <div className="mt-5 grid gap-5 sm:grid-cols-2">
                  <label className="text-[10px] tracking-[0.12em] sm:col-span-2">COUNTRY<select required autoComplete="country" value={customer.country} onChange={e => update("country", e.target.value)} className="mt-2 w-full border-b border-[#C4AD89] bg-transparent py-3 text-sm normal-case tracking-normal outline-none">{COUNTRIES.map(([code, name]) => <option key={code} value={code}>{name}</option>)}</select></label>
                  <label className="text-[10px] tracking-[0.12em] sm:col-span-2">ADDRESS LINE 1<input required autoComplete="address-line1" maxLength={150} value={customer.address1} onChange={e => update("address1", e.target.value)} className="mt-2 w-full border-b border-[#C4AD89] bg-transparent py-3 text-sm normal-case tracking-normal outline-none" /></label>
                  <label className="text-[10px] tracking-[0.12em] sm:col-span-2">ADDRESS LINE 2 (OPTIONAL)<input autoComplete="address-line2" maxLength={150} value={customer.address2} onChange={e => update("address2", e.target.value)} className="mt-2 w-full border-b border-[#C4AD89] bg-transparent py-3 text-sm normal-case tracking-normal outline-none" /></label>
                  <label className="text-[10px] tracking-[0.12em]">CITY<input required autoComplete="address-level2" maxLength={100} value={customer.city} onChange={e => update("city", e.target.value)} className="mt-2 w-full border-b border-[#C4AD89] bg-transparent py-3 text-sm normal-case tracking-normal outline-none" /></label>
                  <label className="text-[10px] tracking-[0.12em]">STATE / REGION<input autoComplete="address-level1" maxLength={100} value={customer.region} onChange={e => update("region", e.target.value)} className="mt-2 w-full border-b border-[#C4AD89] bg-transparent py-3 text-sm normal-case tracking-normal outline-none" /></label>
                  <label className="text-[10px] tracking-[0.12em] sm:col-span-2">POSTAL / ZIP CODE<input required autoComplete="postal-code" maxLength={30} value={customer.postal} onChange={e => update("postal", e.target.value)} className="mt-2 w-full border-b border-[#C4AD89] bg-transparent py-3 text-sm normal-case tracking-normal outline-none" /></label>
                </div>
              </section>
              <p className="border-t border-[#C4AD89] pt-6 text-xs leading-6 text-[#22221F]/65">Your payment is processed by Razorpay. Maison Évrand does not receive or store your card details. Your order is recorded only after server-side payment verification.</p>
              {error && <p role="alert" className="border border-red-800/30 bg-red-50/60 p-4 text-sm text-red-900">{error}</p>}
              <button type="submit" disabled={busy || !scriptReady || paymentPending} className="w-full bg-[#22221F] px-7 py-5 text-center text-[9px] tracking-[0.2em] text-[#F3EFE7] transition hover:bg-[#C4AD89] hover:text-[#22221F] disabled:cursor-not-allowed disabled:opacity-50">{busy ? "PROCESSING SECURE PAYMENT…" : paymentPending ? "PAYMENT VERIFICATION PENDING" : !scriptReady ? "LOADING SECURE PAYMENT…" : "CONTINUE TO RAZORPAY PAYMENT"}</button>
              <p className="text-[10px] leading-5 text-[#22221F]/55">By continuing, you confirm that your delivery details are accurate and agree to the store's published terms and policies.</p>
            </form>
            <aside className="h-fit border border-[#C4AD89] p-6">
              <h2 className="font-serif text-2xl">Order summary</h2>
              <div className="mt-6 space-y-5">{enriched.map((line, index) => <div key={`${line.productId}-${index}`} className="flex justify-between gap-4 border-b border-[#C4AD89]/60 pb-4 text-sm"><div><p>{line.product!.name}</p><p className="mt-1 text-xs text-[#22221F]/60">{line.size} · {line.colour} · Qty {line.quantity}</p></div><span className="whitespace-nowrap tabular-nums">{money(line.product!.price * line.quantity)}</span></div>)}</div>
              <div className="mt-6 flex justify-between font-serif text-xl"><span>Total</span><span className="tabular-nums">{money(total)}</span></div>
              <p className="mt-4 text-xs leading-6 text-[#22221F]/60">All prices are charged in USD. Your bank or card issuer may apply its own currency conversion or foreign transaction fees.</p>
              <Link href="/bag" className="mt-6 inline-block text-[9px] tracking-[0.15em] underline underline-offset-4">EDIT SHOPPING BAG</Link>
            </aside>
          </div>
        )}
      </section>
    </main>
  );
}
