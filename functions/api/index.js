function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

export async function onRequestGet({ env }) {
  if (!env.DB) {
    return json({
      ok: false,
      service: "Maison Évrand API",
      database: "not_bound",
      message: "The Preview D1 binding named DB is not available.",
    }, 503);
  }

  try {
    await env.DB.prepare("SELECT 1 AS ok").first();
    return json({
      ok: true,
      service: "Maison Évrand API",
      database: "connected",
    });
  } catch {
    return json({
      ok: false,
      service: "Maison Évrand API",
      database: "query_failed",
      message: "The D1 binding exists but the database health check failed.",
    }, 503);
  }
}
