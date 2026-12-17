"use client";

import Link from "next/link";
import { useState } from "react";
import { motion } from "framer-motion";
import { Product, PRODUCT_COLOURS, ProductColour } from "@/lib/store";
import StoreHeader from "@/components/StoreHeader";

const SUPPORT_EMAIL = "maison.evrand.support@gmail.com";
const BAG_KEY = "maison-evrand-enquiry-bag";

const COLOUR_SWATCHES: Record<ProductColour, string> = { "Black": "#171717", "Midnight Navy": "#18243A", "Charcoal": "#454545" };

export default function ProductDetails({ product }: { product: Product }) {
  const [size, setSize] = useState("");
  const [colour, setColour] = useState<ProductColour>("Black");
  const selectedImage = product.colourImages[colour] || product.image;
  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(false);
  const [sizeError, setSizeError] = useState("");
  const displayPrice = `${product.price.toFixed(2)} USD`;

  const addToBag = () => {
    if (!size) { setSizeError("Please select a size before adding this piece to your bag."); return; }
    setSizeError("");
    try {
      const saved = JSON.parse(localStorage.getItem(BAG_KEY) || "[]");
      const lines = Array.isArray(saved) ? saved : [];
      const existing = lines.find((line: { productId?: string; size?: string; colour?: string }) => line.productId === product.id && line.size === size && line.colour === colour);
      if (existing) existing.quantity = Math.min(10, (Number(existing.quantity) || 0) + quantity);
      else lines.push({ productId: product.id, size, colour, quantity });
      localStorage.setItem(BAG_KEY, JSON.stringify(lines));
      window.dispatchEvent(new Event("maison-bag-updated"));
      setAdded(true);
    } catch { setAdded(false); }
  };

  const subject = encodeURIComponent(`Enquiry — ${product.name}`);
  const body = encodeURIComponent(`Hello Maison Évrand,\n\nI am interested in ${product.name}.\nPreferred size: ${size || "To discuss"}\nSelected colour: ${colour}\nQuantity: ${quantity}\n\nThank you.`);
  const enquiryLink = `mailto:${SUPPORT_EMAIL}?subject=${subject}&body=${body}`;

  return (
    <main className="min-h-screen bg-[#F3EFE7] text-[#22221F]">
      <StoreHeader />
      <div className="mx-auto grid max-w-6xl gap-12 px-6 py-12 md:grid-cols-2 md:py-20">
        <motion.div initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.65 }}>
          <img key={selectedImage} src={selectedImage} alt={`${product.name} in ${colour}`} onError={(event) => { event.currentTarget.onerror = null; event.currentTarget.src = product.image; }} className="aspect-[4/5] w-full bg-[#F3EFE7] object-cover" />
        </motion.div>
        <motion.section initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.65, delay: 0.1 }} className="flex flex-col justify-center">
          <p className="text-[9px] tracking-[0.26em] text-[#C4AD89]">{product.category}</p>
          <h1 className="mt-5 font-serif text-5xl leading-[1.02] md:text-6xl">{product.name}</h1>
          <p className="mt-5 font-serif text-2xl tracking-wide lining-nums tabular-nums">{displayPrice}</p>
          <p className="mt-7 max-w-lg text-sm leading-8 text-[#22221F]/70">{product.description}</p>
          <div className="mt-8 grid gap-6 border-y border-[#C4AD89] py-6">
            <div><label htmlFor="preferred-size" className="text-[9px] tracking-[0.18em]">SELECT SIZE</label><select id="preferred-size" value={size} onChange={e => { setSize(e.target.value); setSizeError(""); }} className="mt-2 w-full border-b border-[#C4AD89] bg-transparent py-3 text-sm outline-none"><option value="">Choose a size</option>{product.sizes.map(option => <option key={option} value={option}>{option}</option>)}</select>{sizeError && <p role="alert" className="mt-2 text-xs text-red-800">{sizeError}</p>}</div>
            <fieldset><legend className="text-[9px] tracking-[0.18em]">SELECT COLOUR</legend><div className="mt-3 flex flex-wrap gap-3">{PRODUCT_COLOURS.map(option => <button key={option} type="button" onClick={() => { setColour(option); setAdded(false); }} aria-pressed={colour === option} aria-label={option} title={option} className={`flex items-center gap-2 border px-3 py-2 text-xs transition ${colour === option ? "border-[#22221F] bg-white/60" : "border-transparent"}`}><span className="h-5 w-5 rounded-full border border-black/15" style={{backgroundColor:COLOUR_SWATCHES[option]}}/><span>{option}</span>{colour === option && <span aria-hidden="true">✓</span>}</button>)}</div></fieldset>
            <div className="max-w-[140px]"><label htmlFor="quantity" className="text-[9px] tracking-[0.18em]">QUANTITY</label><input id="quantity" type="number" min="1" max="10" value={quantity} onChange={e => setQuantity(Math.min(10, Math.max(1, Number(e.target.value) || 1)))} className="mt-2 w-full border-b border-[#C4AD89] bg-transparent py-3 text-sm outline-none"/></div>
          </div>
          <p className="mt-3 text-xs leading-6 text-[#22221F]/65">Please note: your selected size and colour are checked against fulfilment availability after your order is received.</p>
          <button type="button" onClick={addToBag} className="mt-7 w-full bg-[#22221F] px-7 py-5 text-center text-[9px] tracking-[0.22em] text-[#F3EFE7] transition hover:bg-[#C4AD89] hover:text-[#22221F]">ADD TO SHOPPING BAG</button>
          {added && <p role="status" className="mt-3 text-sm">Added to your shopping bag. <Link href="/bag" className="underline underline-offset-4">View bag</Link></p>}
          <a href={enquiryLink} className="mt-4 block w-full border border-[#22221F] px-7 py-4 text-center text-[9px] tracking-[0.22em] transition hover:bg-[#C4AD89]">ENQUIRE ABOUT THIS PIECE ↗</a>
          <div className="mt-8 border-t border-[#C4AD89] pt-6">
            <p className="text-[9px] tracking-[0.22em]">BEFORE YOU ORDER</p>
            <p className="mt-3 text-sm leading-7 text-[#22221F]/70">Sending an enquiry does not take payment or confirm an order. We verify the item and delivery details first. If a later paid order cannot be fulfilled, we will contact you and arrange the appropriate remedy under the applicable terms and law.</p>
          </div>
          <section id="customer-reviews" className="mt-12 border-t border-[#C4AD89] pt-8">
  <p className="text-[9px] tracking-[0.24em] text-[#C4AD89]">CUSTOMER VOICES</p>
  <h2 className="mt-3 font-serif text-3xl">Reviews &amp; comments</h2>
  <p className="mt-3 max-w-lg text-sm leading-7 text-[#22221F]/70">We value honest feedback from people who have experienced this piece. There are no published reviews yet. We never display invented ratings or testimonials.</p>
  <form className="mt-7 grid gap-4" onSubmit={(event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const rating = String(data.get("rating") || "");
    const reviewer = String(data.get("reviewer") || "").trim();
    const email = String(data.get("email") || "").trim();
    const title = String(data.get("reviewTitle") || "").trim();
    const comment = String(data.get("comment") || "").trim();
    const orderReference = String(data.get("orderReference") || "").trim();
    const publishPermission = data.get("publishPermission") === "on";
    if (!reviewer || !email || !rating || !comment) return;
    const subject = encodeURIComponent("Customer review — " + product.name);
    const body = encodeURIComponent("Product: " + product.name + "\nRating: " + rating + "/5\nName: " + reviewer + "\nEmail: " + email + "\nOrder reference (optional): " + (orderReference || "Not provided") + "\nReview title: " + (title || "Not provided") + "\nPermission to publish: " + (publishPermission ? "Yes" : "No") + "\n\nComment:\n" + comment + "\n\nVerify purchase claims and publish only with permission.");
    window.location.href = "mailto:" + SUPPORT_EMAIL + "?subject=" + subject + "&body=" + body;
  }}>
    <div><label htmlFor="review-rating" className="text-[9px] tracking-[0.18em]">YOUR RATING</label><select id="review-rating" name="rating" required defaultValue="" className="mt-2 w-full border-b border-[#C4AD89] bg-transparent py-3 text-sm outline-none"><option value="" disabled>Select a rating</option><option value="5">5 — Excellent</option><option value="4">4 — Very good</option><option value="3">3 — Good</option><option value="2">2 — Fair</option><option value="1">1 — Poor</option></select></div>
    <div className="grid gap-4 sm:grid-cols-2"><div><label htmlFor="reviewer-name" className="text-[9px] tracking-[0.18em]">YOUR NAME</label><input id="reviewer-name" name="reviewer" required maxLength={80} autoComplete="name" className="mt-2 w-full border-b border-[#C4AD89] bg-transparent py-3 text-sm outline-none" placeholder="Name to display" /></div><div><label htmlFor="reviewer-email" className="text-[9px] tracking-[0.18em]">EMAIL ADDRESS</label><input id="reviewer-email" name="email" type="email" required maxLength={254} autoComplete="email" className="mt-2 w-full border-b border-[#C4AD89] bg-transparent py-3 text-sm outline-none" placeholder="For review follow-up only" /></div></div>
    <div><label htmlFor="review-order" className="text-[9px] tracking-[0.18em]">ORDER REFERENCE (OPTIONAL)</label><input id="review-order" name="orderReference" maxLength={80} className="mt-2 w-full border-b border-[#C4AD89] bg-transparent py-3 text-sm outline-none" placeholder="Helps us verify a purchase" /></div>
    <div><label htmlFor="review-title" className="text-[9px] tracking-[0.18em]">REVIEW TITLE (OPTIONAL)</label><input id="review-title" name="reviewTitle" maxLength={100} className="mt-2 w-full border-b border-[#C4AD89] bg-transparent py-3 text-sm outline-none" placeholder="Summarise your experience" /></div>
    <div><label htmlFor="review-comment" className="text-[9px] tracking-[0.18em]">YOUR REVIEW</label><textarea id="review-comment" name="comment" required minLength={10} maxLength={2000} rows={5} className="mt-2 w-full resize-y border border-[#C4AD89] bg-white/30 p-3 text-sm leading-6 outline-none" placeholder="Share your honest experience with the fit, fabric, finish or service." /></div>
    <label className="flex items-start gap-3 text-xs leading-6 text-[#22221F]/70"><input type="checkbox" name="publishPermission" className="mt-1 accent-[#22221F]" />I give Maison Évrand permission to publish my review with my chosen display name. My email address will not be shown.</label>
    <button type="submit" className="w-full bg-[#22221F] px-6 py-4 text-[9px] tracking-[0.2em] text-[#F3EFE7] transition hover:bg-[#C4AD89] hover:text-[#22221F]">SUBMIT REVIEW</button>
    <p className="text-[11px] leading-6 text-[#22221F]/60">Your email address is used only to follow up on this submission and is not displayed publicly. Reviews are checked before publication. Submitting a review opens your email app; it is not published automatically. Please do not include sensitive personal information.</p>
  </form>
</section>
<div className="mt-7 text-xs leading-7 text-[#22221F]/70"><p>Customer support: <a className="underline underline-offset-4" href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a></p><Link href="/policies/shipping" className="mt-2 inline-block underline underline-offset-4">Shipping information</Link></div>
        </motion.section>
      </div>
    </main>
  );
}
