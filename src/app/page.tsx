
"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { products } from "@/lib/store";

const images = {
  hero: "/images/MyVHnICXPHgtEWdUiKtp6EE7og.png",
  campaign: "/images/ru3TLvsy0HT80IXNLyWVMbbqbs.png",
  founder: "/images/IHikfQsCmoXWCGbMNAvK4uE7a0w.png",
};

const reveal = {
  hidden: { opacity: 0, y: 28 },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.85,
      ease: [0.22, 1, 0.36, 1] as const,
    },
  },
};

const stagger = {
  hidden: {},
  visible: {
    transition: { staggerChildren: 0.13 },
  },
};

export default function Home() {
  const [cartCount, setCartCount] = useState(0);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const filteredProducts = products.filter((product) =>
    `${product.name} ${product.category}`
      .toLowerCase()
      .includes(searchTerm.toLowerCase())
  );

  useEffect(() => {
    const update = () => {
      try {
        const cart = JSON.parse(
          localStorage.getItem("maison-evrand-cart") || "[]"
        );

        setCartCount(
          cart.reduce(
            (sum: number, line: { quantity: number }) =>
              sum + line.quantity,
            0
          )
        );
      } catch {
        setCartCount(0);
      }
    };

    update();

    window.addEventListener("storage", update);
    window.addEventListener("maison-cart-updated", update);

    return () => {
      window.removeEventListener("storage", update);
      window.removeEventListener("maison-cart-updated", update);
    };
  }, []);

  return (
    <main className="min-h-screen overflow-hidden bg-[#f5f1e8] text-[#24221e]">

      {/* HEADER */}

      <motion.header
        initial={{ opacity: 0, y: -18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 1 }}
        className="absolute left-0 top-0 z-40 flex w-full items-center justify-between border-b border-white/25 px-5 py-5 text-white md:px-12"
      >
        <Link
          href="/"
          className="font-serif text-lg tracking-[0.12em] md:text-2xl"
        >
          MAISON ÉVRAND
        </Link>

        <nav className="hidden items-center gap-8 text-[10px] tracking-[0.18em] md:flex">
          <Link href="#collections" className="transition-colors hover:text-[#d8c7a9]">
            COLLECTIONS
          </Link>
          <Link href="#tailoring" className="transition-colors hover:text-[#d8c7a9]">
            TAILORING
          </Link>
          <Link href="#story" className="transition-colors hover:text-[#d8c7a9]">
            OUR STORY
          </Link>
        </nav>

        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
            aria-expanded={mobileMenuOpen}
            className="flex h-10 w-10 items-center justify-center md:hidden"
          >
            <span className="text-xl">{mobileMenuOpen ? "×" : "☰"}</span>
          </button>

          {/* SEARCH */}

          <button
            type="button"
            onClick={() => setSearchOpen(!searchOpen)}
            aria-label="Search products"
            className="transition-opacity hover:opacity-60"
          >
            <svg
              width="21"
              height="21"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
            >
              <circle cx="10.8" cy="10.8" r="6.8" />
              <path d="m16 16 5 5" />
            </svg>
          </button>

          {/* SHOPPING BAG */}

          <Link
            href="/cart"
            aria-label={`Shopping bag, ${cartCount} items`}
            className="relative transition-opacity hover:opacity-60"
          >
            <svg
              width="22"
              height="22"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
            >
              <path d="M4 8h16l-1 13H5L4 8Z" />
              <path d="M9 9V6a3 3 0 0 1 6 0v3" />
            </svg>

            {cartCount > 0 && (
              <span className="absolute -right-2 -top-2 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#d8c7a9] px-1 text-[9px] text-[#24221e]">
                {cartCount}
              </span>
            )}
          </Link>
        </div>

        {mobileMenuOpen && (
          <nav aria-label="Mobile navigation" className="absolute left-0 top-full w-full border-t border-white/20 bg-[#24221e] px-6 py-4 text-white shadow-xl md:hidden">
            <Link onClick={() => setMobileMenuOpen(false)} className="block border-b border-white/10 py-4 text-[10px] tracking-[0.18em]" href="#collections">COLLECTIONS</Link>
            <Link onClick={() => setMobileMenuOpen(false)} className="block border-b border-white/10 py-4 text-[10px] tracking-[0.18em]" href="#tailoring">TAILORING</Link>
            <Link onClick={() => setMobileMenuOpen(false)} className="block border-b border-white/10 py-4 text-[10px] tracking-[0.18em]" href="#story">OUR STORY</Link>
            <Link onClick={() => setMobileMenuOpen(false)} className="block py-4 text-[10px] tracking-[0.18em]" href="/contact">CONTACT THE HOUSE</Link>
          </nav>
        )}

        {/* SEARCH PANEL */}

        {searchOpen && (
          <div className="absolute left-0 top-full w-full border-t border-white/20 bg-[#24221e] p-6 text-white shadow-xl">
            <div className="flex items-center gap-3">
              <input
                autoFocus
                value={searchTerm}
                onChange={(event) => setSearchTerm(event.target.value)}
                placeholder="Search the collection..."
                className="w-full border-b border-white/40 bg-transparent py-3 text-sm outline-none placeholder:text-white/50"
              />

              <button
                type="button"
                onClick={() => {
                  setSearchOpen(false);
                  setSearchTerm("");
                }}
                aria-label="Close search"
                className="text-xl"
              >
                ×
              </button>
            </div>

            <div className="mt-5 space-y-4">
              {filteredProducts.map((product) => (
                <Link
                  key={product.id}
                  href={`/products/${product.slug}`}
                  onClick={() => setSearchOpen(false)}
                  className="block text-sm transition-colors hover:text-[#d8c7a9]"
                >
                  {product.name}
                </Link>
              ))}

              {filteredProducts.length === 0 && (
                <p className="text-sm text-white/60">
                  No products found.
                </p>
              )}
            </div>
          </div>
        )}
      </motion.header>

      {/* HERO */}

      <section className="relative flex min-h-[720px] items-center overflow-hidden bg-[#24221e] md:min-h-screen">
        <motion.img
          src={images.hero}
          alt="Maison Évrand campaign"
          initial={{ scale: 1.08 }}
          animate={{ scale: 1 }}
          transition={{ duration: 2.2, ease: "easeOut" }}
          className="absolute inset-0 h-full w-full object-cover object-center"
        />

        <div className="absolute inset-0 bg-gradient-to-r from-black/75 via-black/35 to-transparent" />

        <motion.div
          variants={stagger}
          initial="hidden"
          animate="visible"
          className="relative z-10 max-w-2xl px-6 pb-8 pt-40 text-[#f5f1e8] md:px-16"
        >
          <motion.p variants={reveal} className="mb-8 text-[10px] tracking-[0.28em]">
            MAISON ÉVRAND / COLLECTION 01
          </motion.p>

          <motion.h1
            variants={reveal}
            className="font-serif text-5xl leading-[0.98] tracking-[-0.035em] md:text-7xl lg:text-8xl"
          >
            THE ART OF
            <br />
            DRESSING
            <br />
            WELL.
          </motion.h1>

          <motion.p
            variants={reveal}
            className="mt-8 max-w-md text-sm leading-7 text-white/85 md:text-base"
          >
            A considered expression of modern elegance, shaped by the traditions of tailoring.
          </motion.p>

          <motion.div variants={reveal}>
            <Link
              href="#collections"
              className="mt-8 inline-flex items-center gap-8 border border-white/70 px-6 py-5 text-[10px] tracking-[0.2em] transition-all duration-500 hover:bg-[#f5f1e8] hover:text-[#24221e]"
            >
              DISCOVER THE COLLECTION
              <span className="text-lg">→</span>
            </Link>
          </motion.div>
        </motion.div>
      </section>

      {/* TAILORING */}

      <motion.section
        id="tailoring"
        variants={stagger}
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, amount: 0.25 }}
        className="grid gap-8 px-6 py-24 md:grid-cols-2 md:items-center md:px-16 md:py-32"
      >
        <motion.div variants={reveal}>
          <p className="mb-6 text-[10px] tracking-[0.25em] text-[#927b5e]">
            THE HOUSE / 001
          </p>

          <h2 className="max-w-xl font-serif text-5xl leading-tight md:text-6xl">
            A House of
            <br />
            Timeless Elegance.
          </h2>
        </motion.div>

        <motion.p
          variants={reveal}
          className="max-w-lg text-sm leading-8 text-[#716b61]"
        >
          Maison Évrand is an independent expression of considered menswear. Rooted in the traditions of European tailoring, the house brings together timeless forms and the ease of modern dressing.
        </motion.p>
      </motion.section>

      {/* COLLECTIONS */}

      <section id="collections" className="bg-[#e9e0d2] px-6 py-24 md:px-16 md:py-28">
        <motion.div
          variants={stagger}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.2 }}
          className="mb-12 flex items-end justify-between"
        >
          <div>
            <motion.p
              variants={reveal}
              className="mb-4 text-[10px] tracking-[0.25em] text-[#927b5e]"
            >
              THE SIGNATURE COLLECTION
            </motion.p>

            <motion.h2 variants={reveal} className="font-serif text-4xl md:text-6xl">
              The Art of Selection.
            </motion.h2>
          </div>

          <motion.span variants={reveal} className="hidden text-xs tracking-widest md:block">
            01 — 04
          </motion.span>
        </motion.div>

        <motion.div
          variants={stagger}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.12 }}
          className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4"
        >
          {products.map((product, index) => (
            <motion.div
              key={product.id}
              variants={reveal}
              whileHover={{ y: -7 }}
              transition={{ duration: 0.4 }}
            >
              <Link href={`/products/${product.slug}`} className="group block">
                <div className="overflow-hidden bg-[#d7cbbc]">
                  <motion.img
                    src={product.image}
                    alt={product.name}
                    whileHover={{ scale: 1.045 }}
                    transition={{ duration: 0.8, ease: "easeOut" }}
                    className="aspect-[3/4] w-full object-cover"
                  />
                </div>

                <div className="flex items-center justify-between border-b border-[#b9aa97] py-5">
                  <div>
                    <p className="mb-2 text-[9px] tracking-[0.2em] text-[#927b5e]">
                      COLLECTION 0{index + 1}
                    </p>

                    <h3 className="font-serif text-xl">
                      {product.name}
                    </h3>

                    <p className="mt-2 text-xs tracking-wide text-[#716b61]">
                      {product.price > 0
                        ? `$${product.price.toFixed(2)} USD`
                        : "Price to be announced"}
                    </p>
                  </div>

                  <span className="text-xl transition-transform duration-500 group-hover:translate-x-1 group-hover:-translate-y-1">
                    ↗
                  </span>
                </div>
              </Link>
            </motion.div>
          ))}
        </motion.div>
      </section>

      {/* CAMPAIGN */}

      <section className="relative min-h-[600px] overflow-hidden bg-[#24221e]">
        <motion.img
          src={images.campaign}
          alt="Maison Évrand campaign"
          initial={{ scale: 1.07 }}
          whileInView={{ scale: 1 }}
          viewport={{ once: true }}
          transition={{ duration: 1.8, ease: "easeOut" }}
          className="absolute inset-0 h-full w-full object-cover"
        />

        <div className="absolute inset-0 bg-black/35" />

        <motion.div
          variants={stagger}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.3 }}
          className="relative z-10 flex min-h-[600px] flex-col justify-end px-6 py-16 text-white md:px-16 md:py-20"
        >
          <motion.p variants={reveal} className="mb-5 text-[10px] tracking-[0.25em]">
            THE ÉVRAND CAMPAIGN
          </motion.p>

          <motion.h2 variants={reveal} className="font-serif text-5xl md:text-7xl">
            Beyond the Occasion.
          </motion.h2>

          <motion.p variants={reveal} className="mt-5 max-w-md text-sm leading-7 text-white/85">
            An expression of elegance that extends beyond the expected.
          </motion.p>
        </motion.div>
      </section>

      {/* PHILOSOPHY */}

      <motion.section
        variants={stagger}
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, amount: 0.35 }}
        className="px-6 py-24 text-center md:px-16 md:py-32"
      >
        <motion.p variants={reveal} className="mb-6 text-[10px] tracking-[0.25em] text-[#927b5e]">
          THE HOUSE PHILOSOPHY
        </motion.p>

        <motion.h2 variants={reveal} className="font-serif text-5xl md:text-7xl">
          Less, But Better.
        </motion.h2>

        <motion.p variants={reveal} className="mx-auto mt-7 max-w-xl text-sm leading-8 text-[#716b61]">
          A belief in thoughtful design, enduring style and the quiet confidence of dressing well.
        </motion.p>
      </motion.section>

      {/* FOUNDER */}

      <section id="story" className="grid bg-[#e9e0d2] md:grid-cols-2">
        <motion.div
          initial={{ opacity: 0, x: -35 }}
          whileInView={{ opacity: 1, x: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 1 }}
          className="min-h-[450px]"
        >
          <img
            src={images.founder}
            alt="Maison Évrand studio photograph"
            className="h-full min-h-[450px] w-full object-cover"
          />
        </motion.div>

        <motion.div
          variants={stagger}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.25 }}
          className="flex flex-col justify-center px-8 py-20 md:px-16"
        >
          <motion.p variants={reveal} className="mb-6 text-[10px] tracking-[0.25em] text-[#927b5e]">
            A FOUNDER'S NOTE
          </motion.p>

          <motion.h2 variants={reveal} className="font-serif text-5xl leading-tight">
            Built on a Belief in Something Better.
          </motion.h2>

          <motion.p variants={reveal} className="mt-7 text-sm leading-8 text-[#716b61]">
            Maison Évrand was founded on a simple belief: that the way we dress should reflect intention, character and individuality.
          </motion.p>
        </motion.div>
      </section>

      {/* FOOTER */}

      <motion.footer
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, amount: 0.15 }}
        variants={stagger}
        className="bg-[#24221e] px-6 py-14 text-[#f5f1e8] md:px-16"
      >
        <motion.div
          variants={reveal}
          className="flex flex-col justify-between gap-8 border-b border-white/20 pb-10 md:flex-row"
        >
          <h2 className="font-serif text-2xl tracking-[0.12em]">
            MAISON ÉVRAND
          </h2>

          <p className="text-xs tracking-widest text-white/60">
            INDEPENDENT LUXURY MENSWEAR
          </p>
        </motion.div>

        <motion.div
          variants={reveal}
          className="grid grid-cols-2 gap-8 border-b border-white/20 py-9 text-[10px] tracking-[0.16em] text-white/65 md:grid-cols-4"
        >
          <div className="space-y-4">
            <p className="text-white">EXPLORE</p>
            <Link className="block hover:text-white" href="#collections">Collections</Link>
            <Link className="block hover:text-white" href="/cart">Shopping Bag</Link>
            <Link className="block hover:text-white" href="#story">Our Story</Link>
          </div>

          <div className="space-y-4">
            <p className="text-white">CUSTOMER CARE</p>
            <Link className="block hover:text-white" href="/policies/shipping">Shipping Policy</Link>
            <Link className="block hover:text-white" href="/policies/returns">Returns & Refunds</Link>
            <Link className="block hover:text-white" href="/policies/cancellation">Cancellation</Link>
            <Link className="block hover:text-white" href="/faq">Frequently Asked Questions</Link>
            <Link className="block hover:text-white" href="/size-guide">Size Guide</Link>
            <Link className="block hover:text-white" href="/contact">Contact the House</Link>
          </div>

          <div className="space-y-4">
            <p className="text-white">INFORMATION</p>
            <Link className="block hover:text-white" href="/policies/privacy">Privacy Policy</Link>
            <Link className="block hover:text-white" href="/policies/terms">Terms & Conditions</Link>
          </div>

          <div className="space-y-4">
            <p className="text-white">THE HOUSE</p>
            <p>
              Independent menswear
              <br />
              A considered way of dressing.
            </p>
            <a className="block hover:text-white" href="mailto:maison.evrand@gmail.com">General enquiries</a>
            <a className="block hover:text-white" href="mailto:maison.evrand.support@gmail.com">Customer support</a>
          </div>
        </motion.div>

        <motion.div
          variants={reveal}
          className="flex flex-col justify-between gap-5 pt-8 text-[10px] tracking-widest text-white/50 md:flex-row"
        >
          <p>© 2026 MAISON ÉVRAND. ALL RIGHTS RESERVED.</p>
          <p>THE ART OF DRESSING WELL.</p>
        </motion.div>
      </motion.footer>
    </main>
  );
}
