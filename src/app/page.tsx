import Link from "next/link";
import { products } from "@/lib/store";

const heroImage = "/images/MyVHnICXPHgtEWdUiKtp6EE7og.png";
const campaignImage = "/images/ru3TLvsy0HT80IXNLyWVMbbqbs.png";

export default function Home() {
  return (
    <main className="min-h-screen overflow-hidden bg-[#F3EFE7] text-[#22221F]">
      <header className="absolute inset-x-0 top-8 z-30 border-b border-[#F3EFE7]/20 text-[#F3EFE7]">
        <div className="mx-auto flex max-w-[1600px] items-center justify-between px-5 py-4 md:px-12 md:py-5">
          <Link href="/" className="whitespace-nowrap font-serif text-[13px] tracking-[0.14em] sm:text-base md:text-xl md:tracking-[0.18em]">MAISON ÉVRAND</Link>
          <nav aria-label="Main navigation" className="hidden items-center gap-9 text-[9px] tracking-[0.22em] md:flex">
            <Link href="#collection" className="transition-opacity hover:opacity-60">THE COLLECTION</Link>
            <Link href="#house" className="transition-opacity hover:opacity-60">THE HOUSE</Link>
            <Link href="#standard" className="transition-opacity hover:opacity-60">OUR STANDARD</Link>
          </nav>
          <a href="mailto:maison.evrand.support@gmail.com?subject=An%20enquiry%20to%20Maison%20Evrand" className="hidden border border-[#F3EFE7]/60 px-4 py-2.5 text-[9px] tracking-[0.2em] transition-colors hover:bg-[#F3EFE7] hover:text-[#22221F] md:inline-flex">ENQUIRE</a>
          <details className="group relative md:hidden">
            <summary aria-label="Open navigation menu" className="flex min-h-11 cursor-pointer list-none items-center gap-3 border border-[#F3EFE7]/60 px-3 text-[9px] tracking-[0.2em] [&::-webkit-details-marker]:hidden">
              MENU <span aria-hidden="true" className="text-base leading-none transition-transform group-open:rotate-45">+</span>
            </summary>
            <nav aria-label="Mobile navigation" className="absolute right-0 top-[calc(100%+12px)] w-[min(82vw,280px)] border border-[#F3EFE7]/15 bg-[#22221F] p-2 text-[#F3EFE7] shadow-2xl">
              <Link href="#collection" className="block border-b border-[#F3EFE7]/10 px-4 py-4 text-[10px] tracking-[0.2em] transition-colors hover:bg-[#F3EFE7]/10">THE COLLECTION</Link>
              <Link href="#house" className="block border-b border-[#F3EFE7]/10 px-4 py-4 text-[10px] tracking-[0.2em] transition-colors hover:bg-[#F3EFE7]/10">THE HOUSE</Link>
              <Link href="#standard" className="block border-b border-[#F3EFE7]/10 px-4 py-4 text-[10px] tracking-[0.2em] transition-colors hover:bg-[#F3EFE7]/10">OUR STANDARD</Link>
              <a href="mailto:maison.evrand.support@gmail.com?subject=An%20enquiry%20to%20Maison%20Evrand" className="block px-4 py-4 text-[10px] tracking-[0.2em] text-[#C4AD89] transition-colors hover:bg-[#F3EFE7]/10">ENQUIRE ↗</a>
            </nav>
          </details>
        </div>
      </header>

      <section className="relative flex min-h-[690px] items-end overflow-hidden bg-[#22221F] md:min-h-[94svh]">
        <img src={heroImage} alt="Maison Évrand editorial menswear campaign" className="absolute inset-0 h-full w-full object-cover object-center" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#22221F]/65 via-[#22221F]/25 to-[#22221F]/10" />
        <div className="relative z-10 mx-auto w-full max-w-[1600px] px-6 pb-20 pt-44 text-[#F3EFE7] md:px-16 md:pb-28">
          <p className="mb-6 text-[9px] tracking-[0.34em] text-[#F3EFE7]/75">MAISON ÉVRAND&nbsp; / &nbsp;THE ART OF DRESSING WELL</p>
          <h1 className="max-w-4xl font-serif text-[clamp(3.8rem,9vw,8.5rem)] leading-[0.88] tracking-[-0.055em]">Dress with<br /><span className="italic font-normal">intention.</span></h1>
          <p className="mt-7 max-w-md text-sm leading-7 text-[#F3EFE7]/85 md:text-base">Modern tailoring. Timeless presence.</p>
          <Link href="#collection" className="mt-9 inline-flex items-center gap-10 border border-[#F3EFE7]/75 px-6 py-4 text-[9px] tracking-[0.22em] transition-all hover:bg-[#F3EFE7] hover:text-[#22221F]">DISCOVER THE EDIT <span className="text-base">↗</span></Link>
        </div>
      </section>

      <section id="house" className="mx-auto grid max-w-[1400px] gap-8 px-6 py-20 md:grid-cols-[1.05fr_0.95fr] md:items-end md:px-16 md:py-28">
        <div>
          <p className="mb-5 text-[9px] tracking-[0.28em] text-[#C4AD89]">THE HOUSE / OUR POINT OF VIEW</p>
          <h2 className="max-w-2xl font-serif text-4xl leading-[1.06] md:text-6xl">Style is not<br />a performance.</h2>
        </div>
        <p className="max-w-lg text-sm leading-8 text-[#22221F]/70 md:justify-self-end">It is found in proportion, intention and the details that matter. Maison Évrand is building a focused wardrobe around considered tailoring and modern essentials.</p>
      </section>

      <section id="collection" className="bg-[#F3EFE7] px-6 py-20 md:px-16 md:py-28">
        <div className="mx-auto max-w-[1400px]">
          <div className="mb-12 flex flex-col justify-between gap-5 md:flex-row md:items-end">
            <div>
              <p className="mb-4 text-[9px] tracking-[0.28em] text-[#C4AD89]">THE COLLECTION</p>
              <h2 className="font-serif text-4xl md:text-6xl">Considered essentials.</h2>
            </div>
            <p className="max-w-xs text-xs leading-6 text-[#22221F]/70">A focused selection. Each piece is reviewed before it is offered.</p>
          </div>
          <div className="grid grid-cols-1 gap-x-5 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
            {products.slice(0, 3).map((product) => (
              <Link key={product.id} href={`/products/${product.slug}`} className="group block">
                <div className="relative overflow-hidden bg-[#F3EFE7]">
                  <img src={product.image} alt={product.name} className="aspect-[4/5] w-full object-cover transition-transform duration-700 group-hover:scale-[1.035]" />
                  <span className="absolute bottom-4 right-4 flex h-10 w-10 items-center justify-center rounded-full bg-[#22221F] text-[#F3EFE7] text-lg transition-transform group-hover:translate-x-1 group-hover:-translate-y-1">↗</span>
                </div>
                <div className="flex items-start justify-between gap-3 border-b border-[#C4AD89] py-5">
                  <div>
                    <p className="mb-2 text-[8px] tracking-[0.2em] text-[#C4AD89]">{product.category}</p>
                    <h3 className="font-serif text-2xl">{product.name}</h3>
                    <p className="mt-2 text-[9px] tracking-[0.12em] text-[#22221F]/70">DETAILS ON ENQUIRY</p>
                  </div>
                </div>
              </Link>
            ))}
          </div>
          <p className="mt-8 border-l-2 border-[#C4AD89] pl-4 text-[10px] leading-6 tracking-[0.04em] text-[#22221F]/75">The collection is being carefully curated. Images are editorial references; supplier stock, exact garment specifications, colours, pricing and delivery are verified individually. No order is accepted until these details are confirmed.</p>
        </div>
      </section>

      <section id="standard" className="grid bg-[#22221F] text-[#F3EFE7] md:grid-cols-2">
        <div className="min-h-[420px] overflow-hidden md:min-h-[620px]">
          <img src={campaignImage} alt="Maison Évrand editorial campaign" className="h-full min-h-[420px] w-full object-cover md:min-h-[620px]" />
        </div>
        <div className="flex flex-col justify-center px-7 py-20 md:px-16 md:py-28">
          <p className="mb-6 text-[9px] tracking-[0.28em] text-[#C4AD89]">THE ÉVRAND STANDARD</p>
          <h2 className="max-w-lg font-serif text-4xl leading-tight md:text-6xl">Fewer pieces.<br />Better considered.</h2>
          <p className="mt-7 max-w-md text-sm leading-8 text-[#F3EFE7]/70">We are selective about what enters the collection. Before an order is accepted, we confirm the garment details, measurements, availability, total price and delivery terms.</p>
          <a href="mailto:maison.evrand.support@gmail.com?subject=Speak%20to%20Maison%20Evrand" className="mt-9 inline-flex w-fit items-center gap-8 border-b border-[#C4AD89] pb-3 text-[9px] tracking-[0.22em] transition-colors hover:text-[#C4AD89]">SPEAK TO THE HOUSE <span className="text-base">↗</span></a>
        </div>
      </section>

      <section className="px-6 py-20 text-center md:px-16 md:py-28">
        <p className="mb-5 text-[9px] tracking-[0.28em] text-[#C4AD89]">THE HOUSE PHILOSOPHY</p>
        <h2 className="font-serif text-4xl md:text-7xl">Quietly distinctive.</h2>
        <p className="mx-auto mt-6 max-w-lg text-sm leading-8 text-[#22221F]/70">Created for those who believe personal style is not about excess, but intention.</p>
      </section>

      <footer className="bg-[#22221F] px-6 py-12 text-[#F3EFE7] md:px-16">
        <div className="mx-auto max-w-[1400px]">
          <div className="flex flex-col justify-between gap-5 border-b border-[#F3EFE7]/15 pb-8 md:flex-row md:items-end">
            <div>
              <p className="font-serif text-2xl tracking-[0.15em]">MAISON ÉVRAND</p>
              <p className="mt-3 text-[8px] tracking-[0.24em] text-[#F3EFE7]/45">MODERN TAILORING. TIMELESS PRESENCE.</p>
            </div>
            <a href="mailto:maison.evrand@gmail.com" className="text-[9px] tracking-[0.18em] text-[#F3EFE7]/70 hover:text-[#F3EFE7]">CONTACT THE HOUSE ↗</a>
          </div>
          <div className="grid grid-cols-2 gap-8 border-b border-[#F3EFE7]/15 py-8 text-[9px] tracking-[0.14em] text-[#F3EFE7]/55 md:grid-cols-4">
            <div className="space-y-3"><p className="text-[#F3EFE7]">EXPLORE</p><Link className="block hover:text-[#F3EFE7]" href="#collection">The collection</Link><Link className="block hover:text-[#F3EFE7]" href="#house">The house</Link></div>
            <div className="space-y-3"><p className="text-[#F3EFE7]">CUSTOMER CARE</p><Link className="block hover:text-[#F3EFE7]" href="/policies/shipping">Shipping</Link><Link className="block hover:text-[#F3EFE7]" href="/policies/returns">Returns</Link></div>
            <div className="space-y-3"><p className="text-[#F3EFE7]">INFORMATION</p><Link className="block hover:text-[#F3EFE7]" href="/policies/privacy">Privacy</Link><Link className="block hover:text-[#F3EFE7]" href="/policies/terms">Terms</Link></div>
            <div className="space-y-3"><p className="text-[#F3EFE7]">ENQUIRIES</p><a className="block break-all hover:text-[#F3EFE7]" href="mailto:maison.evrand@gmail.com">maison.evrand@gmail.com</a><a className="block break-all hover:text-[#F3EFE7]" href="mailto:maison.evrand.support@gmail.com">maison.evrand.support@gmail.com</a></div>
          </div>
          <div className="flex flex-col justify-between gap-3 pt-6 text-[8px] tracking-[0.18em] text-[#F3EFE7]/35 md:flex-row"><p>© 2026 MAISON ÉVRAND</p><p>THE ART OF DRESSING WELL</p></div>
        </div>
      </footer>
    </main>
  );
}
