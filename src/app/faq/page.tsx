import Link from "next/link";

export const metadata = {
  title: "Frequently Asked Questions | Maison Évrand",
  description: "Answers about Maison Évrand product enquiries, sizing, orders and delivery.",
};

const faqs = [
  ["How do I place an order?", "At this stage, begin with a product enquiry. We will personally confirm availability, the exact product details, size options, total price and delivery information before asking you to proceed. An enquiry is not an order and does not collect payment."],
  ["Why are prices shown as enquiry-only?", "Final prices are being verified against the selected supplier, fulfilment cost, destination and applicable payment charges. We will confirm the complete price before accepting an order."],
  ["Can I check fabric and garment details?", "Yes. Ask us for the confirmed fabric composition, fabric weight, construction, lining, fit and care information for the exact item. We will not make unverified material or quality claims."],
  ["How do I choose my size?", "Please use the product's supplier-specific size chart and compare it with a garment that fits you well. If the exact chart is not yet available, contact customer care before ordering. See our size guidance page for measuring instructions."],
  ["When will my order arrive?", "Production and transit times depend on the confirmed item, fulfilment partner and destination. We will provide the available estimate before you confirm an order; delivery dates are not promised until verified."],
  ["What if my item arrives damaged or incorrect?", "Contact customer care with your order reference and clear photographs as soon as possible. We will review the issue against the applicable supplier process and your statutory consumer rights."],
  ["Do you accept payments on this website?", "No online payment is collected through the current enquiry process. Payment instructions are provided only after product availability, price and order details have been confirmed."]
];

export default function FAQPage() {
  return (
    <main className="min-h-screen bg-[#f5f1e8] px-6 py-12 text-[#24221e] md:px-16">
      <header className="border-b border-[#d8cfc1] pb-6"><Link href="/" className="font-serif text-xl tracking-[0.12em]">MAISON ÉVRAND</Link></header>
      <article className="mx-auto max-w-3xl py-20 md:py-28">
        <p className="text-[10px] tracking-[0.25em] text-[#927b5e]">CUSTOMER CARE / FAQ</p>
        <h1 className="mt-5 font-serif text-5xl md:text-7xl">A few answers.</h1>
        <div className="mt-14 divide-y divide-[#d8cfc1] border-y border-[#d8cfc1]">
          {faqs.map(([question, answer]) => <section key={question} className="py-7">
            <h2 className="font-serif text-2xl">{question}</h2>
            <p className="mt-3 text-sm leading-8 text-[#716b61]">{answer}</p>
          </section>)}
        </div>
        <p className="mt-10 text-sm text-[#716b61]">Still have a question? <a className="underline underline-offset-4" href="mailto:maison.evrand.support@gmail.com">Contact customer care</a>.</p>
      </article>
    </main>
  );
}
