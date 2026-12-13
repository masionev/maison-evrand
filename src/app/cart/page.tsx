"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { products, money, CartLine } from "@/lib/store";

export default function CartPage() {
  const [cart, setCart] = useState<CartLine[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try { setCart(JSON.parse(localStorage.getItem("maison-evrand-cart") || "[]")); }
    catch { setCart([]); }
    setReady(true);
  }, []);

  function save(next: CartLine[]) {
    setCart(next);
    localStorage.setItem("maison-evrand-cart", JSON.stringify(next));
    window.dispatchEvent(new Event("maison-cart-updated"));
  }

  const lines = cart.map((line) => ({ ...line, product: products.find((p) => p.id === line.productId) })).filter((line) => line.product);
  const total = lines.reduce((sum, line) => sum + (line.product?.price || 0) * line.quantity, 0);
  const hasUnpriced = lines.some((line) => (line.product?.price || 0) <= 0);

  return (
    <main className="min-h-screen bg-[#f5f1e8] px-6 py-10 text-[#24221e] md:px-16">
      <header className="flex items-center justify-between border-b border-[#d8cfc1] pb-6">
        <Link href="/" className="font-serif text-xl tracking-[0.12em]">MAISON ÉVRAND</Link>
        <Link href="/#collections" className="text-xs tracking-widest underline">CONTINUE SHOPPING</Link>
      </header>
      <section className="mx-auto max-w-4xl py-14">
        <p className="text-[10px] tracking-[0.25em] text-[#927b5e]">YOUR SELECTION</p>
        <h1 className="mt-4 font-serif text-5xl">Shopping Bag</h1>
        {!ready ? <p className="mt-10">Loading your bag…</p> : lines.length === 0 ? (
          <p className="mt-10 text-sm text-[#716b61]">Your shopping bag is currently empty.</p>
        ) : (
          <div className="mt-10 space-y-6">
            {lines.map((line) => (
              <article key={`${line.productId}-${line.size}`} className="flex gap-5 border-b border-[#d8cfc1] pb-6">
                <img src={line.product!.image} alt={line.product!.name} className="h-36 w-28 object-cover" />
                <div className="flex flex-1 flex-col justify-between">
                  <div><h2 className="font-serif text-xl">{line.product!.name}</h2><p className="mt-2 text-xs text-[#716b61]">Size: {line.size}</p><p className="mt-2 text-sm lining-nums tabular-nums">{money(line.product!.price)}</p></div>
                  <div className="flex items-center gap-4 text-xs">
                    <button onClick={() => save(cart.map((x) => x.productId === line.productId && x.size === line.size ? { ...x, quantity: Math.max(1, x.quantity - 1) } : x))} className="border border-[#b9aa97] px-3 py-1">−</button>
                    <span>{line.quantity}</span>
                    <button onClick={() => save(cart.map((x) => x.productId === line.productId && x.size === line.size ? { ...x, quantity: x.quantity + 1 } : x))} className="border border-[#b9aa97] px-3 py-1">+</button>
                    <button onClick={() => save(cart.filter((x) => !(x.productId === line.productId && x.size === line.size)))} className="ml-3 underline">REMOVE</button>
                  </div>
                </div>
              </article>
            ))}
            <div className="ml-auto max-w-sm pt-5">
              <div className="flex justify-between text-sm"><span>Subtotal</span><span>{hasUnpriced ? "To be confirmed" : money(total)}</span></div>
              <p className="mt-3 text-xs leading-6 text-[#716b61]">Shipping and applicable taxes are calculated after destination and delivery options are confirmed.</p>
              <Link href="/checkout" className={`mt-7 block bg-[#24221e] px-6 py-5 text-center text-[10px] tracking-[0.2em] text-white ${hasUnpriced ? "opacity-50" : "hover:bg-[#554b3f]"}`}>CONTINUE TO CHECKOUT</Link>
              {hasUnpriced && <p className="mt-3 text-xs text-[#716b61]">Checkout is unavailable until product prices are configured.</p>}
            </div>
          </div>
        )}
      </section>
    </main>
  );
}
