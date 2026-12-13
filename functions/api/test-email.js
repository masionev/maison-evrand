function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

const TEST_RECIPIENT = "sadiqclg2@gmail.com";

export async function onRequestPost({ request, env }) {
  // This diagnostic endpoint is Preview-only and can only email the founder.
  // It never creates an order, calls Razorpay, or accepts an arbitrary recipient.
  if (env.CF_PAGES_BRANCH !== "cloudflare-development") {
    return json({ error: "Email diagnostics are available only on the development Preview." }, 404);
  }

  const origin = request.headers.get("Origin");
  if (!origin || origin !== new URL(request.url).origin) {
    return json({ error: "Request origin could not be verified." }, 403);
  }

  const supplied = request.headers.get("Authorization") || "";
  const expected = env.EMAIL_TEST_TOKEN || "";
  if (!expected || supplied !== "Bearer " + expected) {
    return json({ error: "Unauthorized." }, 401);
  }

  if (!env.RESEND_API_KEY || !env.RESEND_FROM_EMAIL) {
    return json({
      error: "Email is not configured. Add RESEND_API_KEY and RESEND_FROM_EMAIL to the Cloudflare Pages Preview environment.",
    }, 503);
  }

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Authorization": "Bearer " + env.RESEND_API_KEY,
        "Content-Type": "application/json",
        "Idempotency-Key": "maison-evrand-preview-email-test-v1",
      },
      body: JSON.stringify({
        from: env.RESEND_FROM_EMAIL,
        to: [TEST_RECIPIENT],
        reply_to: "maison.evrand.support@gmail.com",
        subject: "Maison Évrand — website email test",
        text: "This is a Preview-only test of the Maison Évrand website email service. No order was created and no payment was taken. If you received this email, the website can send transactional email through its configured provider.",
      }),
      signal: AbortSignal.timeout(15000),
    });

    const result = await response.json().catch(() => ({}));
    if (!response.ok || !result.id) {
      return json({ error: "The email provider did not accept the test message. Check the Preview sender configuration." }, 502);
    }

    return json({ ok: true, recipient: TEST_RECIPIENT, provider_message_id: result.id });
  } catch {
    return json({ error: "The email provider could not be reached. No order or payment was created." }, 502);
  }
}
