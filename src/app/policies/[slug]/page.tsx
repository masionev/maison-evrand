
import Link from "next/link";
import { notFound } from "next/navigation";

const policies: Record<
  string,
  { title: string; sections: { heading: string; text: string }[] }
> = {
  shipping: {
    title: "Shipping Policy",
    sections: [
      {
        heading: "Order Processing",
        text: "Orders will be reviewed and prepared for dispatch after purchase confirmation. Processing times will be communicated once our fulfilment arrangements are finalised.",
      },
      {
        heading: "Delivery",
        text: "Delivery availability, estimated delivery times and shipping charges depend on the destination and fulfilment partner. Applicable details will be displayed before an order is placed.",
      },
      {
        heading: "Tracking",
        text: "Where tracking is available, shipment information will be shared with the customer after dispatch.",
      },
      {
        heading: "Delays",
        text: "Delivery estimates are not guaranteed. Customs checks, carrier delays and other circumstances may affect delivery.",
      },
    ],
  },

  returns: {
    title: "Returns & Refunds",
    sections: [
      {
        heading: "Return Requests",
        text: "Customers should review product details and sizing information carefully before ordering. The return eligibility, conditions and request process will be published before sales begin.",
      },
      {
        heading: "Product Issues",
        text: "If an item arrives damaged, defective or incorrect, customers should contact customer support with their order details and supporting photographs.",
      },
      {
        heading: "Refunds",
        text: "Approved refunds will be processed using the applicable payment provider's process. Eligibility, timelines and any applicable conditions will be confirmed before launch.",
      },
    ],
  },

  cancellation: {
    title: "Cancellation Policy",
    sections: [
      {
        heading: "Cancellation Requests",
        text: "Customers should submit cancellation requests as soon as possible after placing an order.",
      },
      {
        heading: "Order Status",
        text: "Cancellation availability may depend on whether an order has entered processing, production or dispatch.",
      },
      {
        heading: "Refunds",
        text: "If a cancellation is approved and payment has been collected, any applicable refund will be handled through the original payment method where supported.",
      },
    ],
  },

  privacy: {
    title: "Privacy Policy",
    sections: [
      {
        heading: "Information We Collect",
        text: "Information provided during shopping may include contact details, delivery information and order details. Payment information is handled by the payment provider used at checkout.",
      },
      {
        heading: "How Information Is Used",
        text: "Customer information may be used to process orders, provide customer support, communicate order updates and maintain website security.",
      },
      {
        heading: "Sharing Information",
        text: "Information may be shared with service providers when necessary to operate the store, fulfil orders, process payments or meet legal obligations.",
      },
      {
        heading: "Your Choices",
        text: "Customers may contact the store to ask about their personal information or applicable privacy rights. Contact details must be published before launch.",
      },
    ],
  },

  terms: {
    title: "Terms & Conditions",
    sections: [
      {
        heading: "Using This Website",
        text: "By accessing this website, visitors agree to use it lawfully and not interfere with its operation or security.",
      },
      {
        heading: "Product Information",
        text: "Product descriptions, images, availability and prices should be reviewed before purchase. Product details may be updated where necessary.",
      },
      {
        heading: "Orders",
        text: "An order is subject to availability, payment confirmation and acceptance by the store. Order confirmation does not remove any rights provided by applicable law.",
      },
      {
        heading: "Intellectual Property",
        text: "The Maison Évrand name, branding, website content and original creative materials may not be copied or used without permission.",
      },
      {
        heading: "Updates",
        text: "These terms may be updated when store operations or applicable requirements change. The latest version will be published on this page.",
      },
    ],
  },
};

export function generateStaticParams() {
  return Object.keys(policies).map((slug) => ({ slug }));
}

export default async function PolicyPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const policy = policies[slug];

  if (!policy) notFound();

  return (
    <main className="min-h-screen bg-[#f5f1e8] text-[#24221e]">
      <header className="border-b border-[#d8cdbd] px-6 py-7 md:px-16">
        <Link
          href="/"
          className="font-serif text-xl tracking-[0.12em]"
        >
          MAISON ÉVRAND
        </Link>
      </header>

      <article className="mx-auto max-w-3xl px-6 py-20 md:py-28">
        <p className="mb-5 text-[10px] tracking-[0.25em] text-[#927b5e]">
          MAISON ÉVRAND / CUSTOMER INFORMATION
        </p>

        <h1 className="mb-14 font-serif text-4xl md:text-6xl">
          {policy.title}
        </h1>

        <div className="space-y-10">
          {policy.sections.map((section) => (
            <section key={section.heading}>
              <h2 className="mb-3 font-serif text-2xl">
                {section.heading}
              </h2>
              <p className="text-sm leading-8 text-[#716b61]">
                {section.text}
              </p>
            </section>
          ))}
        </div>

        <div className="mt-16 border-t border-[#d8cdbd] pt-8">
          <Link
            href="/"
            className="text-xs tracking-[0.15em] transition-colors hover:text-[#927b5e]"
          >
            ← BACK TO MAISON ÉVRAND
          </Link>
        </div>
      </article>
    </main>
  );
}
