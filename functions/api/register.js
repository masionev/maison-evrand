function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });
}

function validEmail(value) {
  return /^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(value);
}

export async function onRequestPost({ request, env }) {
  const endpoint = env.MAISON_REGISTRATION_SCRIPT_URL;
  const token = env.MAISON_REGISTRATION_WEBHOOK_TOKEN;

  if (!endpoint || !token) {
    return json({ error: "Customer registration is being configured. Please contact maison.evrand.support@gmail.com." }, 503);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: "Please check the details and try again." }, 400);
  }

  if (!body || typeof body !== "object") return json({ error: "Invalid registration details." }, 400);

  const fullName = typeof body.fullName === "string" ? body.fullName.trim() : "";
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const phone = typeof body.phone === "string" ? body.phone.trim() : "";
  const updates = body.updates === true;
  const honeypot = typeof body.website === "string" ? body.website : "";

  if (honeypot) return json({ ok: true });
  if (fullName.length < 2 || fullName.length > 100 || !validEmail(email) || email.length > 254 || phone.length < 7 || phone.length > 30) {
    return json({ error: "Enter a valid name, email address and phone number." }, 400);
  }

  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token, fullName, email, phone, updates, submittedAt: new Date().toISOString() }),
      signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) return json({ error: "We couldn't send your details right now. Please try again later." }, 502);
    const result = await response.json().catch(() => null);
    if (!result || result.ok !== true) return json({ error: "We couldn't confirm delivery. Please try again later." }, 502);
    return json({ ok: true });
  } catch {
    return json({ error: "The registration email service is temporarily unavailable. Please try again later." }, 502);
  }
}
