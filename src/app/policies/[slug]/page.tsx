import Link from "next/link";
import { notFound } from "next/navigation";

type Policy = {
  title: string;
  notice: string;
  sections: { heading: string; text: string }[];
};

const policies: Record<string, Policy> = {
  shipping: {
    title: "Shipping & Delivery",
    notice: "Standard shipping is USD 50 for the first product and USD 15 for each additional product in the same order, for destinations currently supported at checkout.",
    sections: [
      { heading: "Order verification", text: "Before payment, Maison Évrand confirms the selected product, size, colour, delivery destination, shipping charge and final total shown at checkout. After payment, supplier availability is checked again before any supplier order is placed. If an item cannot be supplied, a full refund is arranged to the original payment method." },
      { heading: "Production and dispatch", text: "Some items may be prepared after an order is confirmed. Production time is separate from transit time and depends on the product, fulfilment partner and destination. We will communicate the available estimate before the customer proceeds with payment." },
      { heading: "Delivery estimates", text: "Any delivery estimate provided is an estimate, not a guaranteed arrival date. Carrier delays, customs processing, public holidays, weather and other events outside our reasonable control may affect delivery." },
      { heading: "Shipping charges, taxes and customs", text: "Standard shipping is USD 50 for the first product and USD 15 for each additional product in the same order. The Signature Tailored Suit counts as one customer product even when its jacket and trousers are dispatched separately. This fixed shipping rule applies to destinations currently supported at checkout. Product prices and shipping are displayed in USD before payment. Import duties, VAT, sales taxes and other border charges are not included unless the final order confirmation expressly states this; customers may be responsible for charges imposed by their destination country, subject to applicable law." },
      { heading: "Tracking and delivery issues", text: "Where tracking is available, details will be shared after dispatch. If a parcel appears delayed or lost, contact customer support so we can investigate with the fulfilment and carrier partners." },
      { heading: "Address accuracy", text: "Customers should provide a complete and accurate delivery address. Contact us promptly if a correction is needed; changes may not be possible after production or dispatch has begun." },
    ],
  },
  returns: {
    title: "Returns & Refunds",
    notice: "Your mandatory consumer rights remain protected. Contact our support team for help with returns, damaged items or refunds.",
    sections: [
      { heading: "Before ordering", text: "Please review the product description, available measurements, colour information and verified order details before making payment. Our team will answer product questions during the enquiry and verification process." },
      { heading: "Damaged, defective or incorrect items", text: "If an item arrives damaged, defective or materially different from the confirmed order, contact maison.evrand.support@gmail.com. Include your order reference, a description of the issue and clear photographs of the item and packaging where practical. We will review the issue and explain the available remedy." },
      { heading: "Returns and statutory rights", text: "Any made-to-order or supplier claim process does not automatically remove statutory cancellation, withdrawal, return or refund rights. The eligibility and process depend on the customer's location and the nature of the item. Nothing in this policy limits mandatory consumer rights." },
      { heading: "Return authorisation", text: "Do not send an item to a supplier or fulfilment address unless Maison Évrand has first provided written return instructions. This helps ensure the item is sent to the correct location and can be tracked." },
      { heading: "Refunds", text: "Where a refund is approved or legally required, it will normally be issued to the original payment method where possible. The time for funds to appear depends on the payment provider and financial institution." },
    ],
  },
  cancellation: {
    title: "Cancellation Policy",
    notice: "Contact our support team as soon as possible if you need to cancel. Any cancellation rights provided by applicable law remain unaffected.",
    sections: [
      { heading: "Enquiries are not orders", text: "Submitting a product enquiry does not create a purchase contract and does not trigger a payment." },
      { heading: "After payment", text: "Once a customer has approved the verified order and payment has been collected, contact maison.evrand.support@gmail.com as soon as possible to request a cancellation. Whether an order can be stopped may depend on its production and dispatch status." },
      { heading: "Consumer rights", text: "Production after an order is placed does not by itself make a standard-size or standard-colour product personalised. Any restriction on cancellation, withdrawal or return applies only where the law in the customer's location permits it. Mandatory consumer rights remain unaffected." },
      { heading: "How to contact us", text: "Include your order reference and the email address used for the order. A cancellation request is not confirmed until we respond in writing." },
    ],
  },
  privacy: {
    title: "Privacy Policy",
    notice: "This policy explains what customer information is used for, when it may be shared with service providers and how to contact us about privacy.",
    sections: [
      { heading: "Information we may collect", text: "During an enquiry, order or review submission, we may receive a customer's name, email address, phone number, delivery address, requested products, size and colour selections, order details, review rating and comment, optional order reference and correspondence. Technical information such as browser and device data may also be processed to operate and secure the website." },
      { heading: "How information is used", text: "Customer information is used to respond to enquiries, verify product and delivery availability, process approved orders and payments, arrange fulfilment, provide support, prevent fraud, maintain website security and meet legal obligations." },
      { heading: "Service providers", text: "Information needed for an approved order may be shared with payment processors, fulfilment partners, shipping carriers, website hosting providers and other service providers. Those providers process information to provide their services or as otherwise permitted by law." },
      { heading: "Payments", text: "Card and payment credentials are handled by the payment provider. Maison Évrand does not intend to receive or store full card details." },
      { heading: "Customer reviews", text: "If a customer submits a review, we use the submitted details to follow up, assess authenticity and moderate the content. A review and chosen display name are published only where the customer has given permission. Email addresses and order references are not displayed publicly. A purchase is marked as verified only after we have checked the order reference against our records." },
      { heading: "Retention and security", text: "We retain customer information only for as long as reasonably necessary for the purposes described in this policy, including order administration, accounting, legal compliance and dispute resolution. We use reasonable technical and organisational safeguards to protect customer information." },
      { heading: "Privacy rights and contact", text: "Depending on location, customers may have rights to access, correct, delete, restrict or object to certain processing of their personal information. Contact maison.evrand.support@gmail.com to submit a privacy request. Where privacy law requires additional information about the data controller or a local representative, that information will be provided to customers in the applicable jurisdiction." },
    ],
  },
  terms: {
    title: "Terms & Conditions",
    notice: "These terms explain how product enquiries are checked and how an order is confirmed before payment.",
    sections: [
      { heading: "About Maison Évrand", text: "Maison Évrand is the customer-facing name of this menswear brand and is used throughout this website and customer communications. Customer support is available at maison.evrand.support@gmail.com. Any legally required seller identity, business address and registration disclosures will be provided as required for the customer’s location before a paid order is accepted." },
      { heading: "Enquiries and order acceptance", text: "A website checkout is a customer purchase request for the products, sizes, colours and delivery total displayed before payment. After payment is verified, Maison Évrand rechecks supplier availability before placing any supplier order. Supplier orders are placed only after this availability review and internal approval. If an item cannot be supplied or delivered, a full refund is arranged to the original payment method." },
      { heading: "Product information and pricing", text: "We aim to describe products and display images, measurements, colours and prices accurately. Images may be illustrative and actual colours may vary by screen. Product prices and verified shipping charges are displayed before payment. Supplier stock is rechecked after payment and before any supplier order is placed. Any known tax or duty treatment is communicated before payment; additional import charges may be collected by local authorities or carriers where applicable." },
      { heading: "Payment and fulfilment", text: "Payments, when requested after order verification, are processed through the stated payment provider. After payment, supplier availability is checked again before any supplier order is placed. If an item cannot be supplied or delivered, Maison Évrand will arrange a full refund to the original payment method, subject to applicable law. Supplier orders are placed only after the availability review and internal approval." },
      { heading: "Intellectual property", text: "The Maison Évrand name, brand identity, website content, original graphics and creative materials are owned by or licensed to Maison Évrand. They may not be copied or used commercially without permission." },
      { heading: "Mandatory rights and governing law", text: "Nothing in these terms excludes rights or remedies that cannot legally be excluded. The governing law, dispute process and any required statutory seller disclosures must be completed using the actual business details and legal advice appropriate to the markets served." },
    ],
  },
};

export function generateStaticParams() {
  return Object.keys(policies).map((slug) => ({ slug }));
}

export default async function PolicyPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const policy = policies[slug];
  if (!policy) notFound();

  return (
    <main className="min-h-screen bg-[#F3EFE7] text-[#22221F]">
      <header className="flex items-center justify-between border-b border-[#C4AD89] px-6 py-7 md:px-16">
        <Link href="/" className="font-serif text-xl tracking-[0.12em]">MAISON ÉVRAND</Link>
        <Link href="/bag" className="text-[9px] tracking-[0.16em]">SHOPPING BAG</Link>
      </header>
      <article className="mx-auto max-w-3xl px-6 py-16 md:py-24">
        <p className="mb-5 text-[10px] tracking-[0.25em] text-[#927b5e]">MAISON ÉVRAND / CUSTOMER INFORMATION</p>
        <h1 className="font-serif text-4xl md:text-6xl">{policy.title}</h1>
        <p className="mt-6 border-l-2 border-[#C4AD89] bg-[#EAE3D8] px-5 py-4 text-xs leading-6 text-[#51493E]">{policy.notice}</p>
        <div className="mt-12 space-y-10">
          {policy.sections.map(section => (
            <section key={section.heading}>
              <h2 className="font-serif text-2xl">{section.heading}</h2>
              <p className="mt-3 text-sm leading-8 text-[#716b61]">{section.text}</p>
            </section>
          ))}
        </div>
        <div className="mt-14 border-t border-[#C4AD89] pt-7">
          <p className="text-xs leading-6 text-[#716b61]">For customer support, orders and privacy requests, contact <a className="underline underline-offset-4" href="mailto:maison.evrand.support@gmail.com">maison.evrand.support@gmail.com</a>. General brand enquiries: <a className="underline underline-offset-4" href="mailto:maison.evrand@gmail.com">maison.evrand@gmail.com</a>.</p>
          <Link href="/" className="mt-8 inline-block text-[9px] tracking-[0.18em] underline underline-offset-4">BACK TO MAISON ÉVRAND</Link>
        </div>
      </article>
    </main>
  );
}
