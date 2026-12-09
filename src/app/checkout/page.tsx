import Link from "next/link";

export default function CheckoutPage() {
  return (
    <main className="min-h-screen bg-[#f5f1e8] px-6 py-12 text-[#24221e]">
      <div className="mx-auto max-w-2xl">
        <Link href="/" className="font-serif text-xl tracking-[0.12em]">MAISON ÉVRAND</Link>
        <h1 className="mt-16 font-serif text-5xl">Checkout</h1>
        <p className="mt-6 text-sm leading-8 text-[#716b61]">
          Online payment is not active yet. We are preparing secure checkout for international customers.
          No payment will be collected on this page.
        </p>
        <p className="mt-4 text-sm leading-8 text-[#716b61]">
          Before launch, connect a supported payment gateway and configure shipping rates, taxes and order fulfilment.
        </p>
        <Link href="/cart" className="mt-10 inline-block border border-[#24221e] px-7 py-4 text-[10px] tracking-[0.2em]">RETURN TO SHOPPING BAG</Link>
      </div>
    </main>
  );
}
