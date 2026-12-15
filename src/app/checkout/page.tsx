"use client";

import Link from "next/link";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { CartLine, money, products } from "@/lib/store";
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
  const [prepared, setPrepared] = useState(false);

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

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    if (!enriched.length) { setError("Your shopping bag is empty."); return; }

    const selectedCountry = COUNTRIES.find(([code]) => code === customer.country)?.[1] || customer.country;
    const itemLines = enriched.map(line =>
      `- ${line.product!.name} | Size: ${line.size} | Colour: ${line.colour} | Quantity: ${line.quantity} | Listed price: ${money(line.product!.price * line.quantity)}`
    ).join("\n");
    const message = [
      "MAISON ÉVRAND — PRODUCT & ORDER ENQUIRY",
      "",
      "CUSTOMER",
      `Name: ${customer.name}`,
      `Email: ${customer.email}`,
      `Phone: ${customer.phone}`,
      "",
      "DELIVERY DESTINATION",
      customer.address1,
      customer.address2,
      `${customer.city}, ${customer.region} ${customer.postal}`,
      selectedCountry,
      "",
      "REQUESTED ITEMS",
      itemLines,
      "",
      `Indicative item total: ${money(total)}`,
      "",
      "Please verify supplier availability, exact product specifications, final delivery cost, applicable taxes/duties and estimated delivery before I make payment.",
      "",
      "I understand this is an enquiry only, not a confirmed order or payment."
    ].filter(Boolean).join("\n");
    const subject = `Maison Évrand order enquiry — ${customer.name}`;
    window.location.href = `mailto:maison.evrand.support@gmail.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(message)}`;
    setPrepared(true);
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
              <div className="border-t border-[#C4AD89] pt-6">
                <p className="text-xs leading-6 text-[#22221F]/65">Submitting this enquiry does not charge your card or confirm an order. We will reply after checking availability, product details and the full delivery cost. If you approve the verified order, we will provide payment instructions separately.</p>
                {error && <p role="alert" className="mt-4 border border-red-800/30 bg-red-50/60 p-4 text-sm text-red-900">{error}</p>}
                <button type="submit" className="mt-6 w-full bg-[#22221F] px-7 py-5 text-center text-[9px] tracking-[0.2em] text-[#F3EFE7] transition hover:bg-[#C4AD89] hover:text-[#22221F]">PREPARE ENQUIRY EMAIL</button>
                {prepared && <p role="status" className="mt-4 text-xs leading-6 text-[#22221F]/70">Your email app should open with the enquiry details. Please press Send in your email app to submit it. If it does not open, email maison.evrand.support@gmail.com and include your selected items and delivery destination.</p>}
              </div>
            </form>
            <aside className="h-fit border border-[#C4AD89] p-6">
              <h2 className="font-serif text-2xl">Enquiry summary</h2>
              <div className="mt-6 space-y-5">{enriched.map((line, index) => <div key={`${line.productId}-${index}`} className="flex justify-between gap-4 border-b border-[#C4AD89]/60 pb-4 text-sm"><div className="flex min-w-0 items-start gap-3"><img src={line.product!.colourImages[line.colour as "Black" | "Midnight Navy" | "Charcoal"] || line.product!.image} alt={`${line.product!.name} in ${line.colour}`} onError={(event) => { event.currentTarget.onerror = null; event.currentTarget.src = line.product!.image; }} className="h-16 w-12 shrink-0 bg-[#F3EFE7] object-cover" /><div className="min-w-0"><p>{line.product!.name}</p><p className="mt-1 text-xs text-[#22221F]/60">{line.size} · {line.colour} · Qty {line.quantity}</p></div></div><span className="whitespace-nowrap tabular-nums">{money(line.product!.price * line.quantity)}</span></div>)}</div>
              <div className="mt-6 flex justify-between font-serif text-xl"><span>Indicative total</span><span className="tabular-nums">{money(total)}</span></div>
              <p className="mt-4 text-xs leading-6 text-[#22221F]/60">This is the listed item total only. Final delivery charges, taxes, duties and availability are confirmed before payment.</p>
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
