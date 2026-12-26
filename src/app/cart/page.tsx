"use client";

import Link from "next/link";
import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function CartPage() {
  const router = useRouter();
  useEffect(() => { router.replace("/bag"); }, [router]);
  return (
    <main className="min-h-screen bg-[#F3EFE7] px-6 py-16 text-[#22221F]">
      <p className="font-serif text-2xl">MAISON ÉVRAND</p>
      <p className="mt-8 text-sm">Opening your shopping bag…</p>
      <Link href="/bag" className="mt-5 inline-block underline underline-offset-4">Continue to shopping bag</Link>
    </main>
  );
}
