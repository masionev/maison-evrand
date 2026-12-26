const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
});

export async function onRequestPost({ request, env }) {
  const origin = request.headers.get("Origin");
  if (!origin || origin !== new URL(request.url).origin) return json({ error: "Request origin could not be verified." }, 403);
  if (!env.DB) return json({ error: "Payment status is temporarily unavailable." }, 503);
  if (!request.headers.get("content-type")?.includes("application/json")) return json({ error: "Send the payment lookup as JSON." }, 415);
  let body;
  try { body = await request.json(); } catch { return json({ error: "Invalid payment lookup." }, 400); }
  const reference = typeof body?.reference === "string" ? body.reference.trim() : "";
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  if (!/^ME-[A-F0-9-]{36}$/i.test(reference) || !/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(email)) {
    return json({ error: "Enter a valid enquiry reference and the email used for that enquiry." }, 400);
  }
  try {
    const record = await env.DB.prepare(`SELECT payment_status, payment_link_url, final_total_minor
      FROM customer_enquiries WHERE id = ? AND lower(customer_email) = ?`).bind(reference, email).first();
    if (!record) return json({ error: "We could not find an enquiry matching that reference and email." }, 404);
    if (record.payment_status === "paid") return json({ ok: true, payment_status: "paid" });
    if (record.payment_status === "link_created" && record.payment_link_url) {
      const parsed = new URL(record.payment_link_url);
      if (parsed.protocol !== "https:" || !["rzp.io", "razorpay.com", "www.razorpay.com"].includes(parsed.hostname)) {
        return json({ error: "The saved payment destination could not be verified. Contact customer support." }, 503);
      }
      return json({ ok: true, payment_status: "link_created", payment_url: parsed.toString(), final_total_minor: record.final_total_minor });
    }
    return json({ ok: true, payment_status: "unpaid" });
  } catch {
    return json({ error: "Payment status could not be checked. Please try again later." }, 503);
  }
}
