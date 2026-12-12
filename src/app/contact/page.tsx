import Link from "next/link";

export const metadata = {
  title: "Contact Maison Évrand",
  description: "Contact Maison Évrand for product, sizing, order and business enquiries.",
};

export default function ContactPage() {
  return (
    <main className="min-h-screen bg-[#f5f1e8] px-6 py-12 text-[#24221e] md:px-16">
      <header className="border-b border-[#d8cfc1] pb-6">
        <Link href="/" className="font-serif text-xl tracking-[0.12em]">MAISON ÉVRAND</Link>
      </header>
      <article className="mx-auto max-w-3xl py-20 md:py-28">
        <p className="text-[10px] tracking-[0.25em] text-[#927b5e]">THE HOUSE / CONTACT</p>
        <h1 className="mt-5 font-serif text-5xl md:text-7xl">Speak to the House.</h1>
        <p className="mt-7 max-w-xl text-sm leading-8 text-[#716b61]">
          We currently handle enquiries personally. Before an order is accepted, we confirm the product, available size and colour, verified garment details, final price and delivery information with you.
        </p>
        <div className="mt-14 grid gap-8 border-t border-[#d8cfc1] pt-8 md:grid-cols-2">
          <section>
            <h2 className="font-serif text-2xl">Customer care</h2>
            <p className="mt-3 text-sm leading-7 text-[#716b61]">For product questions, sizing, order enquiries, shipping and returns.</p>
            <a className="mt-5 inline-block break-all text-sm underline underline-offset-4" href="mailto:maison.evrand.support@gmail.com">maison.evrand.support@gmail.com</a>
          </section>
          <section>
            <h2 className="font-serif text-2xl">General & business</h2>
            <p className="mt-3 text-sm leading-7 text-[#716b61]">For brand, press, partnerships and business enquiries.</p>
            <a className="mt-5 inline-block break-all text-sm underline underline-offset-4" href="mailto:maison.evrand@gmail.com">maison.evrand@gmail.com</a>
          </section>
        </div>
        <Link href="/" className="mt-16 inline-block text-xs tracking-[0.15em] underline underline-offset-4">← BACK TO THE HOUSE</Link>
      </article>
    </main>
  );
}
