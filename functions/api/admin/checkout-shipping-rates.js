const COUNTRIES = new Set(["US","GB","CH","NO","IS","AT","BE","BG","HR","CY","CZ","DK","EE","FI","FR","DE","GR","HU","IE","IT","LV","LT","LU","MT","NL","PL","PT","RO","SK","SI","ES","SE"]);
const PRODUCTS = {
  "blazer-001": new Set(["XS","S","M","L","XL","2XL","3XL","4XL","5XL"]),
  "suit-001": new Set(["S","M","L","XL","2XL","3XL","4XL"]),
  "trouser-001": new Set(["2XS","XS","S","M","L","XL","2XL","3XL","4XL"]),
};
const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"}});
function authorized(request,env){
  const expected=env.ADMIN_API_SECRET||"",supplied=(request.headers.get("Authorization")||"").replace(/^Bearer\\s+/i,"");
  if(expected.length<32||supplied.length!==expected.length)return false;
  let diff=0;for(let i=0;i<expected.length;i++)diff|=expected.charCodeAt(i)^supplied.charCodeAt(i);
  return diff===0;
}
export async function onRequestGet({request,env}){
  if(!authorized(request,env))return json({error:"Unauthorized."},401);
  if(!env.DB)return json({error:"Database is not configured."},503);
  try{
    const rows=await env.DB.prepare("SELECT country_code,product_id,size,shipping_minor,verified_at,verified_by,active FROM checkout_shipping_rates ORDER BY country_code,product_id,size").all();
    return json({rates:rows.results||[]});
  }catch{return json({error:"Shipping-rate records are unavailable. Apply migration 0007 to Preview D1."},503);}
}
export async function onRequestPost({request,env}){
  if(!authorized(request,env))return json({error:"Unauthorized."},401);
  if(!env.DB)return json({error:"Database is not configured."},503);
  let body;try{body=await request.json();}catch{return json({error:"Invalid request."},400);}
  const country=typeof body.country_code==="string"?body.country_code.trim().toUpperCase():"";
  const product=typeof body.product_id==="string"?body.product_id.trim():"";
  const size=typeof body.size==="string"?body.size.trim().toUpperCase():"";
  const amount=Number(body.shipping_usd);
  const note=typeof body.verified_by==="string"?body.verified_by.trim().slice(0,160):"";
  if(!COUNTRIES.has(country)||!PRODUCTS[product]?.has(size)||!Number.isFinite(amount)||!/^\\d+(?:\\.\\d{1,2})?$/.test(String(body.shipping_usd??""))||amount<=0||amount>10000||note.length<5)
    return json({error:"Enter a supported country, valid product and size, a positive USD shipping amount, and a supplier verification note (at least 5 characters)."},400);
  const minor=Math.round(amount*100);
  try{
    await env.DB.prepare(`INSERT INTO checkout_shipping_rates(country_code,product_id,size,shipping_minor,verified_at,verified_by,active)
      VALUES(?,?,?, ?,CURRENT_TIMESTAMP,?,1)
      ON CONFLICT(country_code,product_id,size) DO UPDATE SET
        shipping_minor=excluded.shipping_minor,verified_at=CURRENT_TIMESTAMP,verified_by=excluded.verified_by,active=1`)
      .bind(country,product,size,minor,note).run();
    return json({ok:true,country_code:country,product_id:product,size,shipping_minor:minor});
  }catch{return json({error:"Could not save the shipping rate. Confirm migration 0007 is applied to Preview D1."},503);}
}
export async function onRequestDelete({request,env}){
  if(!authorized(request,env))return json({error:"Unauthorized."},401);
  if(!env.DB)return json({error:"Database is not configured."},503);
  let body;try{body=await request.json();}catch{return json({error:"Invalid request."},400);}
  const country=typeof body.country_code==="string"?body.country_code.trim().toUpperCase():"";
  const product=typeof body.product_id==="string"?body.product_id.trim():"";
  const size=typeof body.size==="string"?body.size.trim().toUpperCase():"";
  if(!COUNTRIES.has(country)||!PRODUCTS[product]?.has(size))return json({error:"Invalid shipping-rate reference."},400);
  try{
    const result=await env.DB.prepare("UPDATE checkout_shipping_rates SET active=0 WHERE country_code=? AND product_id=? AND size=? AND active=1").bind(country,product,size).run();
    if(result.meta?.changes!==1)return json({error:"Active shipping rate not found."},404);
    return json({ok:true});
  }catch{return json({error:"Could not deactivate the shipping rate."},503);}
}
