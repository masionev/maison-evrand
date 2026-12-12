import Link from "next/link";
import { products } from "@/lib/store";

const heroImage = "/images/MyVHnICXPHgtEWdUiKtp6EE7og.png";
const campaignImage = "/images/ru3TLvsy0HT80IXNLyWVMbbqbs.png";

export default function Home() {
  return (
    <main className="min-h-screen bg-[#f4f0e8] text-[#25231f]">
      <header className="absolute inset-x-0 top-0 z-20 border-b border-white/20 text-white">
        <div className="mx-auto flex max-w-[1600px] items-center justify-between px-5 py-5 md:px-12">
          <Link href="/" className="font-serif text-base tracking-[0.17em] md:text-xl">MAISON ÉVRAND</Link>
          <nav className="hidden items-center gap-9 text-[9px] tracking-[0.24em] md:flex">
            <Link href="#collection" className="transition-opacity hover:opacity-60">COLLECTION</Link>
            <Link href="#philosophy" className="transition-opacity hover:opacity-60">THE HOUSE</Link>
            <Link href="#story" className="transition-opacity hover:opacity-60">OUR STORY</Link>
          </nav>
          <a href="mailto:maison.evrand.support@gmail.com?subject=Maison%20%C3%89vrand%20enquiry" className="border border-white/60 px-4 py-2.5 text-[9px] tracking-[0.2em] transition-colors hover:bg-white hover:text-[#25231f]">CONTACT</a>
        </div>
      </header>

      <section className="relative flex min-h-[680px] items-end overflow-hidden bg-[#25231f] md:min-h-[92svh]">
        <img src={heroImage} alt="Maison Évrand menswear campaign" className="absolute inset-0 h-full w-full object-cover object-center" />
        <div className="absolute inset-0 bg-gradient-to-r from-black/65 via-black/25 to-black/10" />
        <div className="relative z-10 mx-auto w-full max-w-[1600px] px-6 pb-20 pt-40 text-[#f4f0e8] md:px-16 md:pb-28">
          <p className="mb-7 text-[9px] tracking-[0.32em] text-white/80">MAISON ÉVRAND&nbsp; / &nbsp;MENSWEAR</p>
          <h1 className="max-w-3xl font-serif text-6xl leading-[0.94] tracking-[-0.045em] md:text-8xl lg:text-[112px]">Elegance.<br />Defined.</h1>
          <p className="mt-7 max-w-sm text-sm leading-7 text-white/85 md:text-base">Refined menswear.<br className="hidden md:block" /> Timeless presence.</p>
          <Link href="#collection" className="mt-9 inline-flex items-center gap-10 border border-white/75 px-6 py-4 text-[9px] tracking-[0.22em] transition-all hover:bg-[#f4f0e8] hover:text-[#25231f]">EXPLORE THE COLLECTION <span className="text-base">↗</span></Link>
        </div>
        <div className="absolute bottom-7 right-7 z-10 hidden text-[9px] tracking-[0.2em] text-white/70 md:block">01 — THE HOUSE OF ÉVRAND</div>
      </section>

      <section id="philosophy" className="mx-auto grid max-w-[1400px] gap-8 px-6 py-20 md:grid-cols-[1fr_1fr] md:items-end md:px-16 md:py-28">
        <div>
          <p className="mb-5 text-[9px] tracking-[0.28em] text-[#927b5e]">THE HOUSE / OUR POINT OF VIEW</p>
          <h2 className="max-w-xl font-serif text-4xl leading-[1.08] md:text-6xl">A quieter kind<br />of distinction.</h2>
        </div>
        <p className="max-w-lg text-sm leading-8 text-[#70695f] md:justify-self-end">A modern menswear perspective, guided by timeless silhouettes and considered details. Each piece is reviewed before it is offered.</p>
      </section>

      <section id="collection" className="bg-[#e9e1d5] px-6 py-20 md:px-16 md:py-28">
        <div className="mx-auto max-w-[1400px]">
          <div className="mb-12 flex flex-col justify-between gap-5 md:flex-row md:items-end">
            <div>
              <p className="mb-4 text-[9px] tracking-[0.28em] text-[#927b5e]">THE EDIT / 01</p>
              <h2 className="font-serif text-4xl md:text-6xl">Selected essentials.</h2>
            </div>
            <p className="max-w-xs text-xs leading-6 text-[#70695f]">A focused wardrobe of tailoring and modern classics. Availability is confirmed individually.</p>
          </div>
          <div className="grid grid-cols-1 gap-x-5 gap-y-12 sm:grid-cols-2 lg:grid-cols-4">
            {products.map((product, index) => (
              <Link key={product.id} href={`/products/${product.slug}`} className="group block">
                <div className="relative overflow-hidden bg-[#d8d0c4]">
                  <img src={product.image} alt={product.name} className="aspect-[3/4] w-full object-cover transition-transform duration-700 group-hover:scale-[1.035]" />
                  <span className="absolute left-4 top-4 bg-[#f4f0e8]/90 px-3 py-2 text-[8px] tracking-[0.18em] text-[#51493e]">0{index + 1} / THE EDIT</span>
                  <span className="absolute bottom-4 right-4 flex h-10 w-10 items-center justify-center rounded-full bg-[#f4f0e8] text-lg transition-transform group-hover:translate-x-1 group-hover:-translate-y-1">↗</span>
                </div>
                <div className="flex items-start justify-between gap-3 border-b border-[#bdb2a3] py-5">
                  <div>
                    <p className="mb-2 text-[8px] tracking-[0.2em] text-[#927b5e]">{product.category}</p>
                    <h3 className="font-serif text-xl md:text-2xl">{product.name}</h3>
                    <p className="mt-2 text-[9px] tracking-[0.12em] text-[#70695f]">DETAILS ON ENQUIRY</p>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="grid bg-[#25231f] text-[#f4f0e8] md:grid-cols-2">
        <div className="min-h-[420px] overflow-hidden md:min-h-[620px]">
          <img src={campaignImage} alt="Maison Évrand editorial campaign" className="h-full min-h-[420px] w-full object-cover md:min-h-[620px]" />
        </div>
        <div className="flex flex-col justify-center px-7 py-20 md:px-16 md:py-28">
          <p className="mb-6 text-[9px] tracking-[0.28em] text-[#c4ad89]">THE ÉVRAND STANDARD</p>
          <h2 className="max-w-lg font-serif text-4xl leading-tight md:text-6xl">Considered in every detail.</h2>
          <p className="mt-7 max-w-md text-sm leading-8 text-white/65">We are building the collection with care. Product specifications, sizing, availability, total price and delivery are confirmed before an order is accepted.</p>
          <a href="mailto:maison.evrand.support@gmail.com?subject=Enquiry%20to%20the%20House" className="mt-9 inline-flex w-fit items-center gap-8 border-b border-[#c4ad89] pb-3 text-[9px] tracking-[0.22em] transition-colors hover:text-[#c4ad89]">SPEAK TO THE HOUSE <span className="text-base">↗</span></a>
        </div>
      </section>

      <section id="story" className="px-6 py-20 text-center md:px-16 md:py-28">
        <p className="mb-5 text-[9px] tracking-[0.28em] text-[#927b5e]">THE HOUSE PHILOSOPHY</p>
        <h2 className="font-serif text-4xl md:text-7xl">Less, but better.</h2>
        <p className="mx-auto mt-6 max-w-lg text-sm leading-8 text-[#70695f]">Created for those who believe personal style is not about excess, but intention.</p>
      </section>

      <footer className="bg-[#25231f] px-6 py-12 text-[#f4f0e8] md:px-16">
        <div className="mx-auto max-w-[1400px]">
          <div className="flex flex-col justify-between gap-5 border-b border-white/15 pb-8 md:flex-row md:items-end">
            <div>
              <p className="font-serif text-2xl tracking-[0.15em]">MAISON ÉVRAND</p>
              <p className="mt-3 text-[8px] tracking-[0.24em] text-white/45">REFINED MENSWEAR. TIMELESS PRESENCE.</p>
            </div>
            <a href="mailto:maison.evrand@gmail.com" className="text-[9px] tracking-[0.18em] text-white/70 hover:text-white">CONTACT THE HOUSE ↗</a>
          </div>
          <div className="grid grid-cols-2 gap-8 border-b border-white/15 py-8 text-[9px] tracking-[0.14em] text-white/55 md:grid-cols-4">
            <div className="space-y-3"><p className="text-white">EXPLORE</p><Link className="block hover:text-white" href="#collection">Collection</Link><Link className="block hover:text-white" href="#story">Our philosophy</Link></div>
            <div className="space-y-3"><p className="text-white">CUSTOMER CARE</p><Link className="block hover:text-white" href="/policies/shipping">Shipping</Link><Link className="block hover:text-white" href="/policies/returns">Returns</Link></div>
            <div className="space-y-3"><p className="text-white">INFORMATION</p><Link className="block hover:text-white" href="/policies/privacy">Privacy</Link><Link className="block hover:text-white" href="/policies/terms">Terms</Link></div>
            <div className="space-y-3"><p className="text-white">ENQUIRIES</p><a className="block break-all hover:text-white" href="mailto:maison.evrand@gmail.com">maison.evrand@gmail.com</a><a className="block break-all hover:text-white" href="mailto:maison.evrand.support@gmail.com">maison.evrand.support@gmail.com</a></div>
          </div>
          <div className="flex flex-col justify-between gap-3 pt-6 text-[8px] tracking-[0.18em] text-white/35 md:flex-row"><p>© 2026 MAISON ÉVRAND</p><p>THE ART OF DRESSING WELL</p></div>
        </div>
      </footer>
    </main>
  );
}
