import { NextResponse } from "next/server";
import { products } from "@/lib/store";

export const runtime = "nodejs";

type CheckoutLine = { productId: string; size: string; quantity: number };

export async function POST(request: Request) {
  try {
    const keyId = process.env.RAZORPAY_KEY_ID;
    const keySecret = process.env.RAZORPAY_KEY_SECRET;
    if (!keyId || !keySecret) return NextResponse.json({ error: "Secure payment is not configured yet." }, { status: 503 });

    const body = await request.json();
    const items = body.items as CheckoutLine[];
    const customer = body.customer as { name?: string; email?: string; phone?: string; address?: string; city?: string; postalCode?: string; country?: string };
    if (!Array.isArray(items) || items.length === 0 || !customer?.name || !customer?.email || !customer?.address || !customer?.city || !customer?.postalCode || !customer?.country) {
      return NextResponse.json({ error: "Please provide your items and complete delivery details." }, { status: 400 });
    }

    let total = 0;
    const orderLines = [];
    for (const item of items) {
      const product = products.find((entry) => entry.id === item.productId);
      if (!product || !product.sizes.includes(item.size) || !Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 10) {
        return NextResponse.json({ error: "Your shopping bag contains an invalid item. Please review it." }, { status: 400 });
      }
      if (!Number.isFinite(product.price) || product.price <= 0) {
        return NextResponse.json({ error: "This product is not available for online payment until its price is confirmed." }, { status: 409 });
      }
      total += Math.round(product.price * 100) * item.quantity;
      orderLines.push({ product: product.name, size: item.size, quantity: item.quantity });
    }

    const receipt = "me_" + Date.now();
    const response = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: {
        Authorization: "Basic " + Buffer.from(keyId + ":" + keySecret).toString("base64"),
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        amount: total, currency: "USD", receipt,
        notes: {
          customer_name: customer.name, customer_email: customer.email, customer_phone: customer.phone || "",
          delivery_address: [customer.address, customer.city, customer.postalCode, customer.country].join(", "),
          items: JSON.stringify(orderLines).slice(0, 500),
        },
      }),
    });
    const data = await response.json();
    if (!response.ok) return NextResponse.json({ error: "Razorpay could not create the payment order. Please try again later." }, { status: 502 });
    return NextResponse.json({ orderId: data.id, amount: data.amount, currency: data.currency, keyId });
  } catch {
    return NextResponse.json({ error: "Unable to start checkout. Please try again." }, { status: 500 });
  }
}
