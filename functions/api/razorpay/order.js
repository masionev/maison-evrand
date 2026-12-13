const PRODUCTS = [
  { id: "suit-001", name: "The Signature Tailored Suit", sizes: ["XS", "S", "M", "L", "XL", "XXL"], price: 0 },
  { id: "blazer-001", name: "The European Blazer", sizes: ["XS", "S", "M", "L", "XL", "XXL"], price: 0 },
  { id: "trouser-001", name: "The Refined Tailored Trouser", sizes: ["XS", "S", "M", "L", "XL", "XXL"], price: 0 },
  { id: "shirt-001", name: "The Essential Dress Shirt", sizes: ["XS", "S", "M", "L", "XL", "XXL"], price: 0 }
];

const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status,
  headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }
});

export async function onRequestPost({ request, env }) {
  try {
    const keyId = env.RAZORPAY_KEY_ID;
    const keySecret = env.RAZORPAY_KEY_SECRET;
    if (!keyId || !keySecret) {
      return json({ error: "Secure payment is not configured yet." }, 503);
    }

    const body = await request.json();
    const items = body.items;
    const customer = body.customer;

    if (!Array.isArray(items) || items.length === 0 ||
        !customer?.name || !customer?.email || !customer?.address ||
        !customer?.city || !customer?.postalCode || !customer?.country) {
      return json({ error: "Please provide your items and complete delivery details." }, 400);
    }

    let total = 0;
    const orderLines = [];

    for (const item of items) {
      const product = PRODUCTS.find((entry) => entry.id === item.productId);
      if (!product || !product.sizes.includes(item.size) ||
          !Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 10) {
        return json({ error: "Your shopping bag contains an invalid item. Please review it." }, 400);
      }
      if (!Number.isFinite(product.price) || product.price <= 0) {
        return json({ error: "This product is not available for online payment until its price is confirmed." }, 409);
      }
      total += Math.round(product.price * 100) * item.quantity;
      orderLines.push({ product: product.name, size: item.size, quantity: item.quantity });
    }

    const receipt = "me_" + crypto.randomUUID().replaceAll("-", "").slice(0, 24);
    const credentials = btoa(keyId + ":" + keySecret);
    const response = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: {
        Authorization: "Basic " + credentials,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        amount: total,
        currency: "USD",
        receipt,
        notes: {
          customer_name: String(customer.name).slice(0, 200),
          customer_email: String(customer.email).slice(0, 200),
          customer_phone: String(customer.phone || "").slice(0, 100),
          delivery_address: [customer.address, customer.city, customer.postalCode, customer.country].join(", ").slice(0, 500),
          items: JSON.stringify(orderLines).slice(0, 500)
        }
      })
    });

    const data = await response.json();
    if (!response.ok) {
      return json({ error: "Razorpay could not create the payment order. Please check your account's international-payment and currency settings." }, 502);
    }

    return json({ orderId: data.id, amount: data.amount, currency: data.currency, keyId });
  } catch {
    return json({ error: "Unable to start checkout. Please try again." }, 500);
  }
}
