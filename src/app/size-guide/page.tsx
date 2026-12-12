import Link from "next/link";

export const metadata = {
  title: "Size Guide | Maison Évrand",
  description: "Practical measuring guidance for choosing menswear sizes at Maison Évrand.",
};

const steps = [
  ["Chest", "Measure around the fullest part of your chest, keeping the tape level and comfortably snug."],
  ["Shoulder", "Measure straight across the back from the edge of one shoulder to the other, using a well-fitting jacket as a reference."],
  ["Waist", "Measure around where you normally wear your trousers. Keep the tape relaxed rather than tight."],
  ["Inside leg", "Measure from the top of the inside leg to the point where you want the trouser hem to fall."],
  ["Sleeve", "With your arm slightly bent, measure from the shoulder point to the wrist bone."]
];

export default function SizeGuidePage() {
  return (
    <main className="min-h-screen bg-[#f5f1e8] px-6 py-12 text-[#24221e] md:px-16">
      <header className="border-b border-[#d8cfc1] pb-6"><Link href="/" className="font-serif text-xl tracking-[0.12em]">MAISON ÉVRAND</Link></header>
      <article className="mx-auto max-w-3xl py-20 md:py-28">
        <p className="text-[10px] tracking-[0.25em] text-[#927b5e]">THE DETAILS / FIT & SIZING</p>
        <h1 className="mt-5 font-serif text-5xl md:text-7xl">The right fit begins with detail.</h1>
        <p className="mt-7 text-sm leading-8 text-[#716b61]">Use these measurements as a starting point. They are body-measuring instructions, not a Maison Évrand garment size chart. Each product must be checked against its own verified supplier measurement chart before an order is confirmed.</p>
        <div className="mt-14 divide-y divide-[#d8cfc1] border-y border-[#d8cfc1]">
          {steps.map(([title, detail]) => <section key={title} className="py-6">
            <h2 className="font-serif text-2xl">{title}</h2>
            <p className="mt-2 text-sm leading-7 text-[#716b61]">{detail}</p>
          </section>)}
        </div>
        <p className="mt-10 text-sm leading-7 text-[#716b61]">Between sizes, or unsure about a garment's fit? Contact us with the product name, your usual size and your measurements. We will help compare them with the product-specific chart when verified.</p>
        <a href="mailto:maison.evrand.support@gmail.com?subject=Sizing%20help" className="mt-7 inline-block border border-[#24221e] px-6 py-4 text-[10px] tracking-[0.18em]">ASK FOR SIZING HELP</a>
      </article>
    </main>
  );
}
