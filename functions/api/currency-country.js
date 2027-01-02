export async function onRequest({ request }) {
  const country = String(request.cf?.country || "US").toUpperCase();
  return new Response(JSON.stringify({ country }), {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "private, no-store",
      "x-content-type-options": "nosniff",
    },
  });
}
