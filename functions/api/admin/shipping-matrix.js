const PRODUCTS = new Set(["blazer-001", "trouser-001", "suit-001"]);
const COUNTRIES = new Set(["US","GB","CH","NO","IS","AT","BE","BG","HR","CY","CZ","DK","EE","FI","FR","DE","GR","HU","IE","IT","LV","LT","LU","MT","NL","PL","PT","RO","SK","SI","ES","SE"]);
const SIZES = {
  "blazer-001": new Set(["XS","S","M","L","XL","2XL","3XL","4XL","5XL"]),
  "trouser-001": new Set(["2XS","XS","S","M","L","XL","2XL","3XL","4XL"]),
  "suit-001": new Set(["S","M","L","XL","2XL","3XL","4XL"]),
};
const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });
function equal(a,b) { if (!a || !b || a.length !== b.length) return false; let d=0; for(let i=0;i<a.length;i++) d|=a.charCodeAt(i)^b.charCodeAt(i); return d===0; }
function authorized(request,env) { const a=env.ADMIN_REVIEW_TOKEN||"", b=request.headers.get("x-admin-review-token")||""; return a.length>=32 && b.length>=32 && equal(a,b); }
function previewOnly(env) { return env.CF_PAGES_BRANCH === "cloudflare-preview"; }
export async function onRequestGet({ request, env }) {
  if (!authorized(request,env)) return json({error:"Unauthorized."},401);
  if (!previewOnly(env)) return json({error:"Shipping matrix edits are restricted to Cloudflare Preview."},403);
  if (!env.DB) return json({error:"Preview database is unavailable."},503);
  try {
    const result=await env.DB.prepare("SELECT country_code,product_id,size,first_item_minor,additional_item_minor,currency,verified,active,verification_note,verified_at FROM shipping_rate_matrix ORDER BY country_code,product_id,size").all();
    return json({rates:result.results||[]});
  } catch { return json({error:"Apply migration 0009 to the Preview D1 database before using the shipping matrix."},503); }
}
export async function onRequestPost({ request, env }) {
  if (!authorized(request,env)) return json({error:"Unauthorized."},401);
  if (!previewOnly(env)) return json({error:"Shipping matrix edits are restricted to Cloudflare Preview."},403);
  if (!env.DB) return json({error:"Preview database is unavailable."},503);
  let body; try { body=await request.json(); } catch { return json({error:"Invalid request."},400); }
  const country=String(body?.country_code||"").trim().toUpperCase();
  const product=String(body?.product_id||"").trim();
  const size=String(body?.size||"").trim();
  const first=Number(body?.first_item_minor), additional=Number(body?.additional_item_minor);
  const note=typeof body?.verification_note==="string" ? body.verification_note.trim().slice(0,240) : "";
  const active=body?.active===false?0:1;
  if (!COUNTRIES.has(country)||!PRODUCTS.has(product)||!SIZES[product].has(size)||
      !Number.isSafeInteger(first)||first<0||first>1000000||
      !Number.isSafeInteger(additional)||additional<0||additional>1000000||
      body?.confirmed!==true||note.length<8) {
    return json({error:"Enter a valid destination, product, size, first/additional-item USD shipping, source note, and confirm that the supplier quote was checked."},400);
  }
  try {
    await env.DB.prepare(`INSERT INTO shipping_rate_matrix
      (country_code,product_id,size,first_item_minor,additional_item_minor,currency,verified,active,verification_note,verified_at,updated_at)
      VALUES (?,?,?,?,?,'USD',1,?,?,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP)
      ON CONFLICT(country_code,product_id,size) DO UPDATE SET
        first_item_minor=excluded.first_item_minor,additional_item_minor=excluded.additional_item_minor,
        currency='USD',verified=1,active=excluded.active,verification_note=excluded.verification_note,
        verified_at=CURRENT_TIMESTAMP,updated_at=CURRENT_TIMESTAMP`)
      .bind(country,product,size,first,additional,active,note).run();
    return json({ok:true,country_code:country,product_id:product,size,first_item_minor:first,additional_item_minor:additional,currency:"USD",verified:true,active:Boolean(active)});
  } catch { return json({error:"Could not save the verified rate. Confirm migration 0009 is applied to Preview D1."},503); }
}
