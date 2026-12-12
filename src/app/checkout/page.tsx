"use client";

import Link from "next/link";
import Script from "next/script";
import { useEffect, useMemo, useState } from "react";
import { products, money, CartLine } from "@/lib/store";

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void };
  }
}

type Customer = { name: string; email: string; phone: string; address: string; city: string; postalCode: string; country: string };

export default function CheckoutPage() {
  const [cart, setCart] = useState<CartLine[]>([]);
  const [customer, setCustomer] = useState<Customer>({ name: "", email: "", phone: "", address: "", city: "", postalCode: "", country: "" });
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try { setCart(JSON.parse(localStorage.getItem("maison-evrand-cart") || "[]")); } catch { setCart([]); }
    setReady(true);
  }, []);

  const lines = useMemo(() => cart.map((line) => ({ ...line, product: products.find((p) => p.id === line.productId) })).filter((line) => line.product), [cart]);
  const total = lines.reduce((sum, line) => sum + (line.product?.price || 0) * line.quantity, 0);
  const canPay = lines.length > 0 && lines.every((line) => (line.product?.price || 0) > 0);

  function update(field: keyof Customer, value: string) { setCustomer((current) => ({ ...current, [field]: value })); }

  async function pay() {
    setMessage("");
    if (!canPay) { setMessage("Online payment will be available after each product's selling price is confirmed."); return; }
    if (!customer.name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customer.email) || !customer.address || !customer.city || !customer.postalCode || !customer.country) {
      setMessage("Please complete your name, valid email and full delivery address.");
      return;
    }
    setLoading(true);
    try {
      const response = await fetch("/api/razorpay/order", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items: cart, customer }),
      });
      const order = await response.json();
      if (!response.ok) throw new Error(order.error || "Could not start payment.");
      if (!window.Razorpay) throw new Error("Secure checkout is still loading. Please try again.");
      const checkout = new window.Razorpay({
        key: order.keyId, amount: order.amount, currency: order.currency, name: "Maison Évrand",
        description: "Considered Menswear", order_id: order.orderId,
        prefill: { name: customer.name, email: customer.email, contact: customer.phone },
        notes: { delivery_country: customer.country },
        theme: { color: "#24221e" },
        handler: async (payment: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }) => {
          const verification = await fetch("/api/razorpay/verify", {
            method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payment),
          });
          const result = await verification.json();
          if (!verification.ok || !result.verified) { setMessage("We could not verify this payment. Please contact customer support before placing another order."); return; }
          localStorage.removeItem("maison-evrand-cart");
          setCart([]);
          setMessage("Payment verified. Your payment reference is " + result.paymentId + ". Our team will contact you about fulfilment.");
        },
      });
      checkout.open();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Checkout could not be started.");
    } finally { setLoading(false); }
  }

  const fields: { key: keyof Customer; label: string; type?: string; required?: boolean }[] = [
    { key: "name", label: "Full name", required: true }, { key: "email", label: "Email address", type: "email", required: true },
    { key: "phone", label: "Phone number", type: "tel" }, { key: "address", label: "Street address", required: true },
    { key: "city", label: "City", required: true }, { key: "postalCode", label: "Postal / ZIP code", required: true },
    { key: "country", label: "Country", required: true },
  ];

  return (
    <main className="min-h-screen bg-[#f5f1e8] px-6 py-12 text-[#24221e] md:px-16">
      <Script src="https://checkout.razorpay.com/v1/checkout.js" strategy="afterInteractive" />
      <div className="mx-auto max-w-3xl">
        <Link href="/" className="font-serif text-xl tracking-[0.12em]">MAISON ÉVRAND</Link>
        <h1 className="mt-16 font-serif text-5xl">Checkout</h1>
        {!ready ? <p className="mt-8">Loading your order…</p> : lines.length === 0 ? (
          <p className="mt-8 text-sm text-[#716b61]">Your shopping bag is empty. <Link className="underline" href="/#collections">Continue shopping</Link>.</p>
        ) : (
          <>
            <section className="mt-10 border-y border-[#d8cfc1] py-6">
              <h2 className="font-serif text-2xl">Your order</h2>
              {lines.map((line) => <div key={line.productId + line.size} className="mt-4 flex justify-between gap-4 text-sm"><span>{line.product?.name} · {line.size} × {line.quantity}</span><span>{money((line.product?.price || 0) * line.quantity)}</span></div>)}
              <div className="mt-6 flex justify-between border-t border-[#d8cfc1] pt-4 text-sm"><span>Subtotal</span><span>{canPay ? money(total) : "Price to be confirmed"}</span></div>
              <p className="mt-3 text-xs leading-6 text-[#716b61]">Shipping and any applicable taxes must be confirmed before payment. Prices are shown in USD.</p>
            </section>
            <section className="mt-10">
              <h2 className="font-serif text-2xl">Delivery details</h2>
              <div className="mt-6 grid gap-4 sm:grid-cols-2">
                {fields.map((field) => <label key={field.key} className="block text-xs tracking-wide">{field.label}<input required={field.required} type={field.type || "text"} value={customer[field.key]} onChange={(event) => update(field.key, event.target.value)} className="mt-2 w-full border border-[#b9aa97] bg-transparent px-4 py-3 text-sm outline-none focus:border-[#24221e]" /></label>)}
              </div>
            </section>
            <button disabled={loading || !canPay} onClick={pay} className="mt-10 w-full bg-[#24221e] px-7 py-5 text-[10px] tracking-[0.2em] text-white disabled:cursor-not-allowed disabled:opacity-40">{loading ? "PREPARING SECURE CHECKOUT…" : "PAY SECURELY WITH RAZORPAY"}</button>
            {!canPay && <p className="mt-3 text-xs leading-6 text-[#716b61]">Payment is not active yet because product prices have not been confirmed. Your delivery details are not submitted until checkout is enabled.</p>}
            {message && <p role="status" className="mt-5 text-sm leading-6 text-[#716b61]">{message}</p>}
            <p className="mt-5 text-xs text-[#716b61]">Payments are verified securely on our server. For order assistance: maison.evrand.support@gmail.com</p>
          </>
        )}
        <Link href="/cart" className="mt-10 inline-block border border-[#24221e] px-7 py-4 text-[10px] tracking-[0.2em]">RETURN TO SHOPPING BAG</Link>
      </div>
    </main>
  );
}
