import { NextResponse } from "next/server";
import { createHmac, timingSafeEqual } from "node:crypto";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const secret = process.env.RAZORPAY_KEY_SECRET;
    if (!secret) return NextResponse.json({ verified: false, error: "Payment verification is not configured." }, { status: 503 });
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = await request.json();
    if (typeof razorpay_order_id !== "string" || typeof razorpay_payment_id !== "string" || typeof razorpay_signature !== "string") {
      return NextResponse.json({ verified: false, error: "Missing payment verification details." }, { status: 400 });
    }
    const expected = createHmac("sha256", secret).update(razorpay_order_id + "|" + razorpay_payment_id).digest("hex");
    const expectedBuffer = Buffer.from(expected, "hex");
    const receivedBuffer = Buffer.from(razorpay_signature, "hex");
    const valid = expectedBuffer.length === receivedBuffer.length && timingSafeEqual(expectedBuffer, receivedBuffer);
    if (!valid) return NextResponse.json({ verified: false }, { status: 400 });
    return NextResponse.json({ verified: true, paymentId: razorpay_payment_id });
  } catch {
    return NextResponse.json({ verified: false, error: "Could not verify this payment." }, { status: 500 });
  }
}
