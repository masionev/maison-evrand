const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status,
  headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
});

function equal(a, b) {
  if (!a || !b || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function authorized(request, env) {
  const expected = env.ADMIN_REVIEW_TOKEN || "";
  const supplied = request.headers.get("x-admin-review-token") || "";
  return expected.length >= 32 && supplied.length >= 32 && equal(expected, supplied);
}

export async function onRequestPost({ request, env }) {
  if (!authorized(request, env)) return json({ error: "Unauthorized." }, 401);
  if (request.headers.get("Origin") !== new URL(request.url).origin) return json({ error: "Request origin could not be verified." }, 403);
  if (!env.DB) return json({ error: "The enquiry database is unavailable." }, 503);

  // This implementation is deliberately Preview + Razorpay TEST mode only.
  // Production/live payment-link creation requires a separate explicit release.
  if (env.CF_PAGES_BRANCH !== "cloudflare-preview" ||
      !env.RAZORPAY_KEY_ID?.startsWith("rzp_test_") ||
      !env.RAZORPAY_KEY_SECRET ||
      env.PAYMENT_LINKS_ENABLED !== "manual-admin-only") {
    return json({ error: "Payment-link creation is locked. Preview must use Razorpay TEST keys and PAYMENT_LINKS_ENABLED=manual-admin-only. Live payment links are not enabled by this release." }, 403);
  }

  if (!request.headers.get("content-type")?.includes("application/json")) return json({ error: "Send JSON." }, 415);
  const raw = await request.text();
  if (raw.length > 4000) return json({ error: "Request too large." }, 413);
  let body;
  try { body = JSON.parse(raw); } catch { return json({ error: "Invalid request." }, 400); }

  const id = typeof body?.id === "string" ? body.id : "";
  const shipping = Number(body?.shipping_minor);
  if (!/^ME-[A-F0-9-]{36}$/i.test(id) ||
      !Number.isSafeInteger(shipping) || shipping < 0 || shipping > 1000000) {
    return json({ error: "Enter a valid enquiry reference and confirmed shipping amount in USD cents." }, 400);
  }

  let locked = false;
  try {
    const enquiry = await env.DB.prepare(`SELECT id, customer_name, customer_email, customer_phone,
      items_json, item_subtotal_minor, currency, payment_status, payment_link_url,
      razorpay_payment_link_id
      FROM customer_enquiries WHERE id = ?`).bind(id).first();
    if (!enquiry) return json({ error: "Enquiry not found." }, 404);
    if (enquiry.currency !== "USD" || !Number.isSafeInteger(enquiry.item_subtotal_minor) || enquiry.item_subtotal_minor <= 0) {
      return json({ error: "This enquiry does not have a valid USD subtotal." }, 422);
    }
    if (enquiry.payment_status !== "unpaid" || enquiry.payment_link_url || enquiry.razorpay_payment_link_id) {
      return json({ error: "This enquiry already has a payment link or payment activity. Reload the record before proceeding." }, 409);
    }
    const total = enquiry.item_subtotal_minor + shipping;
    if (!Number.isSafeInteger(total) || total <= 0 || total > 2000000) {
      return json({ error: "The total is outside the permitted USD amount range." }, 400);
    }

    // Atomic one-time lock prevents double-clicks and concurrent duplicate links.
    const claim = await env.DB.prepare(`UPDATE customer_enquiries
      SET payment_status = 'creating_link', shipping_minor = ?, final_total_minor = ?,
          updated_at = CURRENT_TIMESTAMP
      WHERE id = ? AND payment_status = 'unpaid'
        AND payment_link_url IS NULL AND razorpay_payment_link_id IS NULL`)
      .bind(shipping, total, id).run();
    if (claim.meta?.changes !== 1) return json({ error: "Another request has already started for this enquiry. Reload before proceeding." }, 409);
    locked = true;

    const providerResponse = await fetch("https://api.razorpay.com/v1/payment_links", {
      method: "POST",
      headers: {
        "Authorization": "Basic " + btoa(env.RAZORPAY_KEY_ID + ":" + env.RAZORPAY_KEY_SECRET),
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        amount: total,
        currency: "USD",
        accept_partial: false,
        reference_id: id,
        description: "Maison Évrand order enquiry " + id,
        customer: {
          name: enquiry.customer_name,
          email: enquiry.customer_email,
          contact: enquiry.customer_phone,
        },
        notify: { email: false, sms: false },
        reminder_enable: false,
        notes: { maison_enquiry_id: id, source: "admin_preview" },
      }),
      signal: AbortSignal.timeout(20000),
    });

    const providerLink = await providerResponse.json().catch(() => ({}));
    if (!providerResponse.ok) {
      // Definite client-side rejection: no link should have been created.
      // For server errors, keep the lock because provider outcome may be uncertain.
      if (providerResponse.status >= 400 && providerResponse.status < 500) {
        await env.DB.prepare(`UPDATE customer_enquiries SET payment_status = 'unpaid',
          shipping_minor = NULL, final_total_minor = NULL, updated_at = CURRENT_TIMESTAMP
          WHERE id = ? AND payment_status = 'creating_link'`).bind(id).run();
        locked = false;
      }
      return json({ error: providerLink.error?.description || "Razorpay rejected the payment-link request. Check the enquiry status before retrying." }, 502);
    }

    if (!providerLink.id || !providerLink.short_url ||
        providerLink.reference_id !== id || providerLink.amount !== total ||
        providerLink.currency !== "USD" || providerLink.status !== "created" ||
        providerLink.notify?.email !== false || providerLink.notify?.sms !== false) {
      return json({ error: "Razorpay returned an unexpected result. The enquiry is locked for reconciliation; check Razorpay Payment Links for reference " + id + " before taking further action." }, 502);
    }

    const result = await env.DB.prepare(`UPDATE customer_enquiries
      SET payment_status = 'link_created', payment_link_url = ?,
          razorpay_payment_link_id = ?, updated_at = CURRENT_TIMESTAMP
      WHERE id = ? AND payment_status = 'creating_link'`)
      .bind(providerLink.short_url, providerLink.id, id).run();
    if (result.meta?.changes !== 1) {
      return json({ error: "Razorpay created the link but the enquiry could not be updated. Do not create another link. Reconcile Razorpay reference " + id + " manually." }, 503);
    }
    locked = false;
    return json({
      ok: true,
      payment_url: providerLink.short_url,
      payment_link_id: providerLink.id,
      amount_minor: total,
      currency: "USD",
      notifications_sent: false,
      mode: "test",
    }, 201);
  } catch {
    // An interrupted network request may have created a provider-side link.
    // Keep the lock and reconcile in Razorpay rather than risk a duplicate.
    if (!locked) return json({ error: "Could not create the payment link." }, 503);
    return json({ error: "The provider result is uncertain. The enquiry is locked against duplicate creation. Check Razorpay Payment Links using reference " + id + " before retrying." }, 503);
  }
}
