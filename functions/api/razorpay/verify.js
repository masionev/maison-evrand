const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status,
  headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }
});

function toHex(bytes) {
  return Array.from(new Uint8Array(bytes), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function hmacSha256(secret, message) {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]
  );
  return toHex(await crypto.subtle.sign("HMAC", key, encoder.encode(message)));
}

function constantTimeEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  let mismatch = 0;
  for (let i = 0; i < a.length; i++) mismatch |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return mismatch === 0;
}

export async function onRequestPost({ request, env }) {
  try {
    const secret = env.RAZORPAY_KEY_SECRET;
    const keyId = env.RAZORPAY_KEY_ID;
    if (!secret || !keyId) {
      return json({ verified: false, error: "Payment verification is not configured." }, 503);
    }

    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = await request.json();
    if (typeof razorpay_order_id !== "string" || typeof razorpay_payment_id !== "string" ||
        typeof razorpay_signature !== "string") {
      return json({ verified: false, error: "Missing payment verification details." }, 400);
    }

    const expected = await hmacSha256(secret, razorpay_order_id + "|" + razorpay_payment_id);
    if (!constantTimeEqual(expected, razorpay_signature.toLowerCase())) {
      return json({ verified: false, error: "Payment signature could not be verified." }, 400);
    }

    // Confirm the payment belongs to this order and is captured before treating it as paid.
    const paymentResponse = await fetch("https://api.razorpay.com/v1/payments/" + encodeURIComponent(razorpay_payment_id), {
      headers: { Authorization: "Basic " + btoa(keyId + ":" + secret) }
    });
    if (!paymentResponse.ok) {
      return json({ verified: false, error: "Payment status could not be confirmed. Please contact customer support." }, 502);
    }

    const payment = await paymentResponse.json();
    if (payment.order_id !== razorpay_order_id || payment.status !== "captured") {
      return json({ verified: false, error: "Payment has not been captured for this order yet." }, 409);
    }

    return json({ verified: true, paymentId: razorpay_payment_id });
  } catch {
    return json({ verified: false, error: "Could not verify this payment." }, 500);
  }
}
