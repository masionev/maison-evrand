import Link from "next/link";

const policyLinks = [
  { href: "/policies/shipping", title: "Shipping & Delivery", description: "Production, delivery estimates, shipping charges and tracking." },
  { href: "/policies/returns", title: "Returns & Refunds", description: "How to report an issue and request an eligible return or refund." },
  { href: "/policies/cancellation", title: "Cancellation Policy", description: "How to request cancellation and how statutory rights are respected." },
  { href: "/policies/privacy", title: "Privacy Policy", description: "How customer information is used, shared and protected." },
  { href: "/policies/terms", title: "Terms & Conditions", description: "The terms that apply to enquiries and verified orders." },
];

export default function PoliciesPage() {
  return (
    <main className="min-h-screen bg-[#F3EFE7] text-[#22221F]">
      <header className="flex items-center justify-between border-b border-[#C4AD89] px-6 py-7 md:px-16">
        <Link href="/" className="font-serif text-xl tracking-[0.12em]">MAISON ÉVRAND</Link>
        <Link href="/bag" className="text-[9px] tracking-[0.16em]">SHOPPING BAG</Link>
      </header>
      <section className="mx-auto max-w-3xl px-6 py-16 md:py-24">
        <p className="mb-5 text-[10px] tracking-[0.25em] text-[#927b5e]">MAISON ÉVRAND / CUSTOMER INFORMATION</p>
        <h1 className="font-serif text-4xl md:text-6xl">Customer policies.</h1>
        <p className="mt-6 max-w-2xl text-sm leading-8 text-[#716b61]">
          Clear information about enquiries, verified orders, delivery, returns and the way customer information is handled.
        </p>
        <div className="mt-12 divide-y divide-[#C4AD89] border-y border-[#C4AD89]">
          {policyLinks.map((policy) => (
            <Link key={policy.href} href={policy.href} className="group flex items-center justify-between gap-6 py-7">
              <span>
                <span className="block font-serif text-2xl">{policy.title}</span>
                <span className="mt-2 block text-xs leading-6 text-[#716b61]">{policy.description}</span>
              </span>
              <span aria-hidden="true" className="text-xl transition-transform group-hover:translate-x-1">→</span>
            </Link>
          ))}
        </div>
        <p className="mt-10 text-xs leading-6 text-[#716b61]">
          Before accepting paid orders, Maison Évrand will provide any seller identity, business address and other disclosures required by the laws that apply to the customer’s location. Delivery costs and available fulfilment options are confirmed individually before payment.
        </p>
        <p className="mt-8 border-t border-[#C4AD89] pt-6 text-xs leading-6 text-[#716b61]">
          Customer support: <a className="underline underline-offset-4" href="mailto:maison.evrand.support@gmail.com">maison.evrand.support@gmail.com</a>.
          {" "}General enquiries: <a className="underline underline-offset-4" href="mailto:maison.evrand@gmail.com">maison.evrand@gmail.com</a>.
        </p>
        <Link href="/" className="mt-8 inline-block text-[9px] tracking-[0.18em] underline underline-offset-4">BACK TO MAISON ÉVRAND</Link>
      </section>
    </main>
  );
}
