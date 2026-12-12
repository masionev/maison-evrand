import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

function validEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

export async function POST(request: NextRequest) {
  const endpoint = process.env.MAISON_REGISTRATION_SCRIPT_URL;
  const token = process.env.MAISON_REGISTRATION_WEBHOOK_TOKEN;

  if (!endpoint || !token) {
    return NextResponse.json(
      { error: "Customer registration is being configured. Please contact maison.evrand.support@gmail.com." },
      { status: 503 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Please check the details and try again." }, { status: 400 });
  }

  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Invalid registration details." }, { status: 400 });
  }

  const data = body as Record<string, unknown>;
  const fullName = typeof data.fullName === "string" ? data.fullName.trim() : "";
  const email = typeof data.email === "string" ? data.email.trim().toLowerCase() : "";
  const phone = typeof data.phone === "string" ? data.phone.trim() : "";
  const updates = data.updates === true;
  const honeypot = typeof data.website === "string" ? data.website : "";

  if (honeypot) return NextResponse.json({ ok: true });
  if (fullName.length < 2 || fullName.length > 100 || !validEmail(email) || email.length > 254 || phone.length < 7 || phone.length > 30) {
    return NextResponse.json({ error: "Enter a valid name, email address and phone number." }, { status: 400 });
  }

  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        token,
        fullName,
        email,
        phone,
        updates,
        submittedAt: new Date().toISOString(),
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) {
      return NextResponse.json({ error: "We couldn't send your details right now. Please try again later." }, { status: 502 });
    }
    const result = await response.json().catch(() => null);
    if (!result || result.ok !== true) {
      return NextResponse.json({ error: "We couldn't confirm delivery. Please try again later." }, { status: 502 });
    }
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "The registration email service is temporarily unavailable. Please try again later." }, { status: 502 });
  }
}
