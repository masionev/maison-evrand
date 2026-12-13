import Link from "next/link";
import { notFound } from "next/navigation";

const policies: Record<string, { title: string; updated: string; sections: { heading: string; body: string }[] }> = {
  returns: {
    title: "Returns & Refunds",
    updated: "Draft policy — review before publishing",
    sections: [
      { heading: "Made-to-order items", body: "Some items are produced after an order is placed. Being made to order does not by itself remove statutory cancellation or withdrawal rights. Any legal exception for personalised or clearly customised goods applies only where the law permits it. Customers in the EU and UK retain applicable statutory rights for standard goods, including the applicable withdrawal period." },
      { heading: "Damaged, defective or incorrect items", body: "If an item arrives damaged, defective, materially misprinted or different from what you ordered, contact Maison Évrand promptly. Please include your order number, clear photographs of the item and packaging, and a description of the issue. We will review the claim and, where eligible, arrange a replacement or refund." },
      { heading: "Reporting time", body: "Please contact us as soon as reasonably possible if an item arrives damaged, defective or incorrect, and include photographs where practical. Any request to report an issue within a supplier claim window is an operational request only; it does not shorten or remove any consumer rights or legal time limits that apply to your order." },
      { heading: "Items not eligible for a supplier-funded claim", body: "Claims may be declined where the issue results from incorrect size, colour or address information supplied at checkout; customer-caused damage; normal variation between screen colours and the physical item; or a change of mind, where the law permits this exclusion." },
      { heading: "How to contact us", body: "For returns, refunds and product assistance, email maison.evrand.support@gmail.com. Do not send items back to a supplier or fulfilment address unless we have first provided written return instructions." },
      { heading: "Refund processing", body: "If a refund is approved, it will be issued to the original payment method where possible. The time for the funds to appear depends on the payment provider and financial institution." }
    ]
  },
  shipping: {
    title: "Shipping & Delivery",
    updated: "Draft policy — destination rates must be configured",
    sections: [
      { heading: "Made to order", body: "Products are prepared after an order is placed. Production time is separate from transit time and varies by product category, destination, shipping service and seasonal conditions." },
      { heading: "Delivery estimates", body: "Any delivery estimate shown at checkout is an estimate, not a guaranteed arrival date. International shipments may be affected by customs processing, carrier delays, public holidays, weather and other events outside our reasonable control." },
      { heading: "Shipping charges and customs", body: "The website currently displays prices in USD. Any standard delivery charge included in the displayed price and any destination-specific delivery limitation must be confirmed before fulfilment. Import duties, VAT, sales taxes and other border charges are not represented as included unless the checkout or order confirmation expressly says so. Customers may be responsible for charges imposed by their destination country." },
      { heading: "Tracking", body: "Where tracking is available, tracking details will be shared after dispatch. Please allow time for the carrier's tracking page to show its first scan." },
      { heading: "Incorrect address", body: "Customers are responsible for entering a complete and accurate delivery address. Contact us immediately if you notice an error. Changes may not be possible once an order has entered production or been dispatched." },
      { heading: "Lost or delayed parcels", body: "If tracking stops updating or a parcel appears lost, contact us so we can investigate with the fulfilment and shipping partners. Any replacement or refund will be assessed under the applicable shipping terms and consumer law." }
    ]
  },
  cancellation: {
    title: "Cancellation Policy",
    updated: "Draft policy — review before publishing",
    sections: [
      { heading: "Before production", body: "If you request cancellation before production begins, we will check whether the order can still be stopped and, if accepted, arrange a refund." },
      { heading: "After production begins or delivery", body: "Production may begin shortly after payment, so a pre-dispatch cancellation request may not always be possible. However, production after an order is placed does not by itself make a standard-size or standard-colour product personalised, and it does not remove any statutory cancellation, withdrawal, return or refund rights. Any restriction on cancellation or return applies only where the law in the customer's location permits it. Where a statutory withdrawal right applies, customers may exercise it within the legally required period and follow the return instructions we provide." },
      { heading: "How to request cancellation or withdrawal", body: "Email maison.evrand.support@gmail.com as soon as possible and include your order number. A request is not confirmed until we reply in writing. Nothing in this policy limits mandatory consumer rights, including applicable EU and UK withdrawal rights for standard goods." }
    ]
  },
  privacy: {
    title: "Privacy Policy",
    updated: "Draft policy — complete with your business and provider details",
    sections: [
      { heading: "Information we collect", body: "When you browse or place an order, the store may collect contact details, delivery and billing information, order details, and technical information such as device and browser data." },
      { heading: "How information is used", body: "Information is used to process orders, arrange delivery, provide customer support, prevent fraud, maintain the website and meet legal obligations." },
      { heading: "Service providers", body: "Information necessary to fulfil an order may be shared with payment processors, fulfilment partners, shipping carriers, website hosting providers and other service providers. They should use it only to provide their services or as otherwise permitted by law." },
      { heading: "Cookies and analytics", body: "The website may use essential cookies and, if enabled, analytics or advertising technologies. Any non-essential tracking should be configured in accordance with applicable consent requirements." },
      { heading: "Your rights", body: "Depending on your location, you may have rights to access, correct, delete or restrict certain personal information. Contact us using the customer-service details published on the website to make a request." },
      { heading: "Contact and retention", body: "We retain information only for as long as reasonably necessary for the purposes described above, including legal, accounting and dispute-resolution requirements. Add your verified business contact details before launch." }
    ]
  },
  terms: {
    title: "Terms & Conditions",
    updated: "Draft policy — review before publishing",
    sections: [
      { heading: "About the store", body: "This website is operated under the Maison Évrand brand. Before launch, the legal seller name, business registration details (where applicable), geographic business address and governing-law information must be published here. Brand and support email addresses are not a substitute for legally required seller disclosures." },
      { heading: "Product information", body: "We aim to display product descriptions, images, sizes and colours accurately. Actual colours may vary by screen and production process. Product availability, descriptions and prices may change before an order is accepted." },
      { heading: "Orders and payment", body: "Payment is collected through the payment provider at checkout. After payment, Maison Évrand manually checks supplier availability and destination fulfilment. If an item cannot be supplied or delivered, we will contact the customer and arrange an appropriate refund to the original payment method, subject to applicable law and provider processing. A payment confirmation does not mean supplier availability has already been verified." },
      { heading: "Made-to-order products", body: "Some products are made to order. Production may begin soon after payment, which can limit cancellation options. Any limitation is subject to mandatory consumer rights in the customer's jurisdiction." },
      { heading: "Intellectual property", body: "Website content, brand identity, text, graphics and original creative materials are owned by or licensed to Maison Évrand and may not be copied or used commercially without permission." },
      { heading: "Liability and governing law", body: "Nothing in these terms excludes rights or remedies that cannot legally be excluded. Add the correct legal business name, registered address and governing-law details before launch; do not publish guessed legal details." }
    ]
  }
};

export default async function PolicyPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const policy = policies[slug];
  if (!policy) notFound();

  return (
    <main className="min-h-screen bg-[#f5f1e8] px-6 py-12 text-[#24221e] md:px-16">
      <header className="flex items-center justify-between border-b border-[#d8cfc1] pb-6">
        <Link href="/" className="font-serif text-xl tracking-[0.12em]">MAISON ÉVRAND</Link>
        <Link href="/cart" className="text-xs tracking-widest">SHOPPING BAG</Link>
      </header>
      <article className="mx-auto max-w-3xl py-16">
        <p className="text-[10px] tracking-[0.25em] text-[#927b5e]">MAISON ÉVRAND / CUSTOMER CARE</p>
        <h1 className="mt-5 font-serif text-5xl">{policy.title}</h1>
        <p className="mt-4 text-xs text-[#927b5e]">{policy.updated}</p>
        <div className="mt-12 space-y-9">
          {policy.sections.map((section) => (
            <section key={section.heading}>
              <h2 className="font-serif text-2xl">{section.heading}</h2>
              <p className="mt-3 text-sm leading-8 text-[#716b61]">{section.body}</p>
            </section>
          ))}
        </div>
        <p className="mt-12 border-t border-[#d8cfc1] pt-6 text-xs leading-6 text-[#716b61]">These draft terms are not legal advice. They must be checked against the laws that apply to your business and customers before the store goes live.</p>
      </article>
      <footer className="border-t border-[#d8cfc1] pt-6 text-xs tracking-widest"><Link href="/">BACK TO MAISON ÉVRAND</Link></footer>
    </main>
  );
}
