"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { Product } from "@/lib/store";

const SUPPORT_EMAIL = "maison.evrand.support@gmail.com";

export default function ProductDetails({ product }: { product: Product }) {
  const subject = encodeURIComponent(`Enquiry — ${product.name}`);
  const body = encodeURIComponent(
    `Hello Maison Évrand,\n\nI am interested in ${product.name}.\n\nMy preferred size: \nMy preferred colour: \nDelivery country: \n\nPlease confirm the exact fabric composition, garment measurements, current availability, complete price and delivery estimate.\n\nThank you.`
  );
  const enquiryLink = `mailto:${SUPPORT_EMAIL}?subject=${subject}&body=${body}`;

  return (
    <main className="min-h-screen bg-[#F3EFE7] text-[#22221F]">
      <header className="flex items-center justify-between border-b border-[#C4AD89] px-6 py-6 md:px-12">
        <Link href="/" className="font-serif text-xl tracking-[0.12em]">MAISON ÉVRAND</Link>
        <a href={`mailto:${SUPPORT_EMAIL}`} className="text-[9px] tracking-[0.18em]">CONTACT THE HOUSE</a>
      </header>

      <div className="mx-auto grid max-w-6xl gap-12 px-6 py-12 md:grid-cols-2 md:py-20">
        <motion.div initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.65 }}>
          <img src={product.image} alt={product.name} className="aspect-[4/5] w-full bg-[#F3EFE7] object-cover" />
        </motion.div>

        <motion.section initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.65, delay: 0.1 }} className="flex flex-col justify-center">
          <p className="text-[9px] tracking-[0.26em] text-[#C4AD89]">{product.category}</p>
          <h1 className="mt-5 font-serif text-5xl leading-[1.02] md:text-6xl">{product.name}</h1>
          <p className="mt-5 text-[9px] tracking-[0.2em] text-[#22221F]/65">PRICE & AVAILABILITY ON ENQUIRY</p>
          <p className="mt-7 max-w-lg text-sm leading-8 text-[#22221F]/70">{product.description}</p>

          <div className="mt-8 border-y border-[#C4AD89] py-6">
            <p className="text-[9px] tracking-[0.22em]">BEFORE YOU ORDER</p>
            <p className="mt-3 text-sm leading-7 text-[#22221F]/70">This is a collection preview, not a confirmed in-stock item. We verify the exact supplier garment, fabric composition, measurements, available colours, stock, total price and delivery to your country before accepting an order.</p>
          </div>

          <a href={enquiryLink} className="mt-8 block w-full bg-[#22221F] px-7 py-5 text-center text-[9px] tracking-[0.22em] text-[#F3EFE7] transition hover:bg-[#C4AD89] hover:text-[#22221F]">
            REQUEST DETAILS <span aria-hidden="true">↗</span>
          </a>
          <p className="mt-4 text-xs leading-6 text-[#22221F]/70">An enquiry is not an order. No payment is taken through this email link.</p>
          <div className="mt-7 text-xs leading-7 text-[#22221F]/70">
            <p>Customer support: <a className="underline underline-offset-4" href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a></p>
            <Link href="/policies/shipping" className="mt-2 inline-block underline underline-offset-4">Shipping information</Link>
          </div>
        </motion.section>
      </div>
    </main>
  );
}
