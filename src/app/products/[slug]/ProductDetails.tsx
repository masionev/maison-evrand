
"use client";

import Link from "next/link";
import { useState } from "react";
import { motion } from "framer-motion";
import { money, CartLine, Product } from "@/lib/store";

export default function ProductDetails({
  product,
}: {
  product: Product;
}) {
  const [size, setSize] = useState("");
  const [message, setMessage] = useState("");

  function addToBag() {
    if (!size) {
      setMessage("Please select a size first.");
      return;
    }

    if (product.price <= 0) {
      const subject = encodeURIComponent(`Maison Évrand enquiry — ${product.name}`);
      const body = encodeURIComponent(`Hello Maison Évrand,\n\nI would like to enquire about:\nProduct: ${product.name}\nSelected size: ${size}\n\nPlease confirm current availability, product details and price.\n\nThank you.`);
      window.location.href = `mailto:maison.evrand.support@gmail.com?subject=${subject}&body=${body}`;
      return;
    }

    const key = "maison-evrand-cart";

    const cart: CartLine[] = JSON.parse(
      localStorage.getItem(key) || "[]"
    );

    const existing = cart.find(
      (line) =>
        line.productId === product.id &&
        line.size === size
    );

    if (existing) {
      existing.quantity += 1;
    } else {
      cart.push({
        productId: product.id,
        size,
        quantity: 1,
      });
    }

    localStorage.setItem(key, JSON.stringify(cart));
    window.dispatchEvent(new Event("maison-cart-updated"));

    setMessage("Added to your shopping bag.");
  }

  return (
    <main className="min-h-screen bg-[#f5f1e8] text-[#24221e]">
      <header className="flex items-center justify-between border-b border-[#d8cfc1] px-6 py-6 md:px-12">
        <Link
          href="/"
          className="font-serif text-xl tracking-[0.12em]"
        >
          MAISON ÉVRAND
        </Link>

        <Link href="/cart" className="text-xs tracking-widest">
          SHOPPING BAG
        </Link>
      </header>

      <div className="mx-auto grid max-w-6xl gap-12 px-6 py-12 md:grid-cols-2 md:py-20">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8 }}
        >
          <img
            src={product.image}
            alt={product.name}
            className="w-full object-cover"
          />
        </motion.div>

        <motion.section
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.12 }}
          className="flex flex-col justify-center"
        >
          <p className="text-[10px] tracking-[0.25em] text-[#927b5e]">
            {product.category}
          </p>

          <h1 className="mt-5 font-serif text-4xl md:text-5xl">
            {product.name}
          </h1>

          <p className="mt-5 text-lg">
            {money(product.price)}
          </p>

          <p className="mt-8 max-w-lg text-sm leading-8 text-[#716b61]">
            {product.description}
          </p>

          <div className="mt-10">
            <div className="mb-4 flex items-center justify-between gap-4">
              <p className="text-[10px] tracking-[0.2em]">SELECT SIZE</p>
              <Link href="/size-guide" className="text-[10px] tracking-[0.12em] underline underline-offset-4">SIZE GUIDE</Link>
            </div>

            <div className="flex flex-wrap gap-2">
              {product.sizes.map((item) => (
                <button
                  key={item}
                  onClick={() => {
                    setSize(item);
                    setMessage("");
                  }}
                  className={`border px-5 py-3 text-xs transition ${
                    size === item
                      ? "border-[#24221e] bg-[#24221e] text-white"
                      : "border-[#b9aa97] hover:border-[#24221e]"
                  }`}
                >
                  {item}
                </button>
              ))}
            </div>
          </div>

          <button
            onClick={addToBag}
            className="mt-8 w-full bg-[#24221e] px-7 py-5 text-[10px] tracking-[0.2em] text-white transition hover:bg-[#554b3f]"
          >
            {product.price > 0 ? "ADD TO SHOPPING BAG" : "ENQUIRE ABOUT THIS PIECE"}
          </button>

          {message && (
            <p
              aria-live="polite"
              className="mt-4 text-sm text-[#716b61]"
            >
              {message}
            </p>
          )}

          <div className="mt-10 border-t border-[#d8cfc1] pt-6 text-xs leading-7 text-[#716b61]">
            <p>
              Made to order. Production and delivery estimates
              depend on the selected item and destination.
            </p>

            <Link
              href="/policies/shipping"
              className="mt-2 inline-block underline underline-offset-4"
            >
              View shipping information
            </Link>
          </div>
        </motion.section>
      </div>
    </main>
  );
}
