
"use client";

import { motion } from "framer-motion";

const images = {
  hero: "/images/MyVHnICXPHgtEWdUiKtp6EE7og.png",
  suits: "/images/My4FqFzCyLn0zFKaieMNVkNHbvM.png",
  blazers: "/images/wyaJG2pxuddmsOd1wrPHRxXps1c.png",
  trousers: "/images/s8JEs1JQikF7Opo8tls4WieSL9k.png",
  shirts: "/images/Q68DoS2Q0oEVF0OovMs0aJHhXg.png",
  campaign: "/images/ru3TLvsy0HT80IXNLyWVMbbqbs.png",
  founder: "/images/IHikfQsCmoXWCGbMNAvK4uE7a0w.png",
};

const collections = [
  { name: "Tailored Suits", image: images.suits, number: "01" },
  { name: "The Blazer Collection", image: images.blazers, number: "02" },
  { name: "Refined Trousers", image: images.trousers, number: "03" },
  { name: "Essential Shirts", image: images.shirts, number: "04" },
];

const reveal = {
  hidden: { opacity: 0, y: 35 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.9, ease: [0.22, 1, 0.36, 1] },
  },
};

const stagger = {
  hidden: {},
  visible: {
    transition: {
      staggerChildren: 0.16,
    },
  },
};

export default function Home() {
  return (
    <main className="min-h-screen overflow-hidden bg-[#f5f1e8] text-[#24221e]">

      {/* HEADER */}
      <motion.header
        initial={{ opacity: 0, y: -15 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 1.1, delay: 0.2 }}
        className="absolute left-0 top-0 z-20 flex w-full items-center justify-between border-b border-white/30 px-6 py-6 text-white md:px-12"
      >
        <a href="#" className="font-serif text-xl tracking-[0.12em] md:text-2xl">
          MAISON ÉVRAND
        </a>

        <nav className="hidden items-center gap-10 text-xs tracking-wide md:flex">
          <a href="#collections" className="transition-colors duration-500 hover:text-[#d8c7a9]">New Collection</a>
          <a href="#tailoring" className="transition-colors duration-500 hover:text-[#d8c7a9]">Tailoring</a>
          <a href="#collections" className="transition-colors duration-500 hover:text-[#d8c7a9]">Clothing</a>
          <a href="#story" className="transition-colors duration-500 hover:text-[#d8c7a9]">Our Story</a>
        </nav>

        <div className="flex items-center gap-5 text-lg">
          <span aria-label="Search">⌕</span>
          <span aria-label="Account">♙</span>
          <span aria-label="Shopping bag">♧</span>
        </div>
      </motion.header>

      {/* HERO */}
      <section className="relative flex min-h-[760px] items-center overflow-hidden bg-[#24221e] md:min-h-screen">

        <motion.img
          src={images.hero}
          alt="Maison Évrand original campaign model wearing a charcoal tailored suit"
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

          <motion.h1 variants={reveal} className="font-serif text-5xl leading-[0.98] tracking-[-0.035em] md:text-7xl lg:text-8xl">
            THE ART OF
            <br />
            DRESSING
            <br />
            WELL.
          </motion.h1>

          <motion.p variants={reveal} className="mt-8 max-w-md text-sm leading-7 text-white/85 md:text-base">
            A considered expression of modern elegance, shaped by the
            traditions of tailoring.
          </motion.p>

          <motion.a
            variants={reveal}
            href="#collections"
            whileHover={{ backgroundColor: "#f5f1e8", color: "#24221e" }}
            transition={{ duration: 0.35 }}
            className="mt-8 inline-flex items-center gap-8 border border-white/70 px-6 py-5 text-[10px] tracking-[0.2em]"
          >
            DISCOVER THE COLLECTION <span className="text-lg">→</span>
          </motion.a>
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

        <motion.p variants={reveal} className="max-w-lg text-sm leading-8 text-[#716b61]">
          Maison Évrand is an independent expression of considered menswear.
          Rooted in the traditions of European tailoring, the house brings
          together timeless forms and the ease of modern dressing.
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
            <motion.p variants={reveal} className="mb-4 text-[10px] tracking-[0.25em] text-[#927b5e]">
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
          {collections.map((item) => (
            <motion.a
              href="#pieces"
              key={item.number}
              variants={reveal}
              whileHover={{ y: -7 }}
              transition={{ duration: 0.45 }}
              className="group"
            >
              <div className="overflow-hidden bg-[#d7cbbc]">
                <motion.img
                  src={item.image}
                  alt={item.name}
                  whileHover={{ scale: 1.045 }}
                  transition={{ duration: 0.8, ease: "easeOut" }}
                  className="aspect-[3/4] w-full object-cover"
                />
              </div>

              <div className="flex items-center justify-between border-b border-[#b9aa97] py-5">
                <div>
                  <p className="mb-2 text-[9px] tracking-[0.2em] text-[#927b5e]">
                    COLLECTION {item.number}
                  </p>
                  <h3 className="font-serif text-xl">{item.name}</h3>
                </div>
                <motion.span
                  whileHover={{ x: 5, y: -5 }}
                  className="text-xl"
                >
                  ↗
                </motion.span>
              </div>
            </motion.a>
          ))}
        </motion.div>
      </section>

      {/* CAMPAIGN */}
      <section className="relative min-h-[600px] overflow-hidden bg-[#24221e]">

        <motion.img
          src={images.campaign}
          alt="Maison Évrand original Beyond the Occasion campaign"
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
          A belief in thoughtful design, enduring style and the quiet
          confidence of dressing well.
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
            alt="Maison Évrand original tailoring studio photograph"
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
            Maison Évrand was founded on a simple belief: that the way we
            dress should reflect intention, character and individuality.
          </motion.p>
        </motion.div>
      </section>

      {/* FOOTER */}
      <motion.footer
        initial={{ opacity: 0 }}
        whileInView={{ opacity: 1 }}
        viewport={{ once: true }}
        transition={{ duration: 1.1 }}
        className="bg-[#24221e] px-6 py-14 text-[#f5f1e8] md:px-16"
      >
        <div className="flex flex-col justify-between gap-8 border-b border-white/20 pb-10 md:flex-row">
          <h2 className="font-serif text-2xl tracking-[0.12em]">
            MAISON ÉVRAND
          </h2>
          <p className="text-xs tracking-widest text-white/60">
            INDEPENDENT LUXURY MENSWEAR
          </p>
        </div>

        <div className="flex flex-col justify-between gap-5 pt-8 text-[10px] tracking-widest text-white/50 md:flex-row">
          <p>© 2026 MAISON ÉVRAND. ALL RIGHTS RESERVED.</p>
          <p>THE ART OF DRESSING WELL.</p>
        </div>
      </motion.footer>

    </main>
  );
}
