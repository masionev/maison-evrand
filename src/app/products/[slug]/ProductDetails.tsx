"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { Product } from "@/lib/store";

const SUPPORT_EMAIL = "maison.evrand.support@gmail.com";

export default function ProductDetails({ product }: { product: Product }) {
  const subject = encodeURIComponent(`Product enquiry — ${product.name}`);
  const body = encodeURIComponent(
    `Hello Maison Évrand,\n\nI would like to enquire about: ${product.name}.\n\nPreferred size: (please advise)\nPreferred colour: (please advise)\nDelivery country: \n\nPlease share current availability, exact garment measurements, fabric composition, total price and delivery estimate.\n\nThank you.`
  );
  const enquiryLink = `mailto:${SUPPORT_EMAIL}?subject=${subject}&body=${body}`;

  return (
    <main className="min-h-screen bg-[#f5f1e8] text-[#24221e]">
      <header className="flex items-center justify-between border-b border-[#d8cfc1] px-6 py-6 md:px-12">
        <Link href="/" className="font-serif text-xl tracking-[0.12em]">MAISON ÉVRAND</Link>
        <a href={`mailto:${SUPPORT_EMAIL}`} className="text-xs tracking-widest">CONTACT THE HOUSE</a>
      </header>

      <div className="mx-auto grid max-w-6xl gap-12 px-6 py-12 md:grid-cols-2 md:py-20">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8 }}>
          <img src={product.image} alt={product.name} className="w-full object-cover" />
        </motion.div>

        <motion.section initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, delay: 0.12 }} className="flex flex-col justify-center">
          <p className="text-[10px] tracking-[0.25em] text-[#927b5e]">{product.category}</p>
          <h1 className="mt-5 font-serif text-4xl md:text-5xl">{product.name}</h1>
          <p className="mt-5 text-sm tracking-wide text-[#716b61]">PRICE AND AVAILABILITY ON ENQUIRY</p>
          <p className="mt-8 max-w-lg text-sm leading-8 text-[#716b61]">{product.description}</p>

          <div className="mt-9 border-y border-[#d8cfc1] py-6">
            <p className="text-[10px] tracking-[0.2em]">A PERSONAL ENQUIRY</p>
            <p className="mt-3 text-sm leading-7 text-[#716b61]">
              Ask our team for current availability, garment measurements, fabric composition, colour options, final pricing and delivery information for your destination. No payment is taken through this enquiry.
            </p>
          </div>

          <a href={enquiryLink} className="mt-8 block w-full bg-[#24221e] px-7 py-5 text-center text-[10px] tracking-[0.2em] text-white transition hover:bg-[#554b3f]">
            ENQUIRE ABOUT THIS PIECE
          </a>
          <p className="mt-4 text-xs leading-6 text-[#716b61]">
            An enquiry is not an order. We confirm product details, availability, total cost and delivery terms with you before any purchase is accepted.
          </p>
          <div className="mt-8 text-xs leading-7 text-[#716b61]">
            <p>Customer support: <a className="underline underline-offset-4" href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a></p>
            <Link href="/policies/shipping" className="mt-2 inline-block underline underline-offset-4">View shipping information</Link>
          </div>
        </motion.section>
      </div>
    </main>
  );
}
