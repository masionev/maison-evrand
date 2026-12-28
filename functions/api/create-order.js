const CATALOG = {
  "suit-001": { name: "Signature Tailored Suit", price: 17999 },
  "blazer-001": { name: "European Blazer", price: 11999 },
  "trouser-001": { name: "Signature Tailored Trousers", price: 8499 },
};
const SIZES_BY_PRODUCT = {
  "blazer-001": new Set(["XS","S","M","L","XL","2XL","3XL","4XL","5XL"]),
  "trouser-001": new Set(["2XS","XS","S","M","L","XL","2XL","3XL","4XL"]),
  "suit-001": new Set(["S","M","L","XL","2XL","3XL","4XL"]),
};
const COLOURS = new Set(["Black","Midnight Navy","Charcoal"]);
const COUNTRIES = new Set(["US","GB","CH","NO","IS","AT","BE","BG","HR","CY","CZ","DK","EE","FI","FR","DE","GR","HU","IE","IT","LV","LT","LU","MT","NL","PL","PT","RO","SK","SI","ES","SE"]);
const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"}});
const clean=(v,n)=>typeof v==="string"?v.trim().slice(0,n):"";
async function sha(value){const d=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(value));return Array.from(new Uint8Array(d),b=>b.toString(16).padStart(2,"0")).join("");}
export async function onRequestPost({request,env}){
 if(env.PAYMENTS_ENABLED!=="verified-manual-approval"||env.DIRECT_CHECKOUT_ENABLED!=="true")return json({error:"Direct checkout is not enabled yet. No payment has been taken."},403);
 const origin=request.headers.get("Origin");if(!origin||origin!==new URL(request.url).origin)return json({error:"Request origin could not be verified."},403);
 if(!env.DB||!env.RAZORPAY_KEY_ID||!env.RAZORPAY_KEY_SECRET)return json({error:"Secure checkout is not configured."},503);
 const raw=await request.text();if(raw.length>16000)return json({error:"Checkout details are too large."},413);
 let body;try{body=JSON.parse(raw)}catch{return json({error:"Please check your checkout details."},400)}
 const idempotencyKey=clean(request.headers.get("Idempotency-Key"),80);
 if(!/^[A-Za-z0-9_-]{20,80}$/.test(idempotencyKey))return json({error:"Refresh checkout and try again. A secure checkout reference is missing."},400);
 const customer={name:clean(body?.customer?.name,100),email:clean(body?.customer?.email,254).toLowerCase(),phone:clean(body?.customer?.phone,30),address1:clean(body?.customer?.address1,150),address2:clean(body?.customer?.address2,150),city:clean(body?.customer?.city,100),region:clean(body?.customer?.region,100),postal:clean(body?.customer?.postal,30),country:clean(body?.customer?.country,2).toUpperCase()};
 if(customer.name.length<2||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customer.email)||!/^[+][1-9]\d{6,14}$/.test(customer.phone)||customer.address1.length<3||customer.city.length<2||customer.postal.length<2||!COUNTRIES.has(customer.country))return json({error:"Enter a valid name, email, phone number and complete delivery address in a supported country."},400);
 if(!Array.isArray(body.items)||body.items.length<1||body.items.length>10)return json({error:"Your shopping bag is empty or contains too many items."},400);
 const items=[];let subtotal=0,shipping=0;
 for(const line of body.items){
  const product=CATALOG[line?.productId],size=clean(line?.size,5),colour=clean(line?.colour,30),quantity=Number(line?.quantity);
  if(!product||!SIZES_BY_PRODUCT[line.productId]?.has(size)||!COLOURS.has(colour)||!Number.isInteger(quantity)||quantity<1||quantity>10)return json({error:"One or more items in your bag are invalid."},400);
  subtotal+=product.price*quantity;
  items.push({productId:line.productId,name:product.name,size,colour,quantity,unitPriceMinor:product.price});
 }
 if(!Number.isSafeInteger(subtotal)||subtotal<=0||subtotal>2000000)return json({error:"The product subtotal is outside the permitted range."},400);
 items.sort((a,b)=>[a.productId,a.size,a.colour].join("|").localeCompare([b.productId,b.size,b.colour].join("|")));
 const fingerprint=await sha(JSON.stringify({customer,items}));
 let checkoutStage="database-read";
 try{
  const existing=await env.DB.prepare("SELECT request_fingerprint,state,order_id,razorpay_order_id,amount_minor,currency FROM checkout_idempotency_requests WHERE idempotency_key=?").bind(idempotencyKey).first();

  for(const item of items){
   const rate=await env.DB.prepare("SELECT shipping_minor FROM checkout_shipping_rates WHERE country_code=? AND product_id=? AND size=? AND active=1 AND verified_at IS NOT NULL").bind(customer.country,item.productId,item.size).first();
   if(!rate||!Number.isSafeInteger(rate.shipping_minor)||rate.shipping_minor<=0)return json({error:"Shipping for your selected items and delivery destination has not been verified yet. No payment has been taken. Please contact customer support."},409);
   shipping+=rate.shipping_minor*item.quantity;
  }
  const amount=subtotal+shipping;
  if(!Number.isSafeInteger(amount)||amount<=0||amount>2000000)return json({error:"The final checkout total is outside the permitted range."},400);
  let ownsProcessingClaim=false;
  if(existing){
   if(existing.request_fingerprint!==fingerprint)return json({error:"This checkout reference was already used for different details. Refresh checkout to start again."},409);
   if(existing.state==="created")return json({ok:true,order_id:existing.razorpay_order_id,amount:existing.amount_minor,currency:existing.currency,key_id:env.RAZORPAY_KEY_ID,reused:true});
   if(existing.state==="processing"){
    // Recover abandoned claims only after the 2-minute lease has expired.
    const reclaimed=await env.DB.prepare("UPDATE checkout_idempotency_requests SET updated_at=CURRENT_TIMESTAMP WHERE idempotency_key=? AND state='processing' AND updated_at<=datetime('now', '-2 minutes')").bind(idempotencyKey).run();
    if(!reclaimed.meta?.changes)return json({error:"Your secure checkout is still being prepared. Please wait a moment and retry; do not submit another payment."},409);
    ownsProcessingClaim=true;
   }else{
    const reclaimed=await env.DB.prepare("UPDATE checkout_idempotency_requests SET state='processing',updated_at=CURRENT_TIMESTAMP WHERE idempotency_key=? AND state='failed'").bind(idempotencyKey).run();
    if(!reclaimed.meta?.changes)return json({error:"Checkout is being recovered. Please retry in a moment."},409);
    ownsProcessingClaim=true;
   }
  }
  checkoutStage="idempotency-write";
  if(!existing){
  await env.DB.prepare("INSERT INTO checkout_idempotency_requests(idempotency_key,request_fingerprint,state,amount_minor,currency) VALUES(?,?,'processing',?,'USD')").bind(idempotencyKey,fingerprint,amount).run();
   ownsProcessingClaim=true;
  }
  const savedOrder=await env.DB.prepare("SELECT order_id,razorpay_order_id,amount_minor,currency FROM orders WHERE checkout_idempotency_key=?").bind(idempotencyKey).first();
  if(savedOrder){
   await env.DB.prepare("UPDATE checkout_idempotency_requests SET state='created',order_id=?,razorpay_order_id=?,amount_minor=?,currency=?,updated_at=CURRENT_TIMESTAMP WHERE idempotency_key=?").bind(savedOrder.order_id,savedOrder.razorpay_order_id,savedOrder.amount_minor,savedOrder.currency,idempotencyKey).run();
   return json({ok:true,order_id:savedOrder.razorpay_order_id,amount:savedOrder.amount_minor,currency:savedOrder.currency,key_id:env.RAZORPAY_KEY_ID,reused:true});
  }
  const internalOrderId=crypto.randomUUID(),receipt="ME"+internalOrderId.replace(/-/g,"").slice(0,32);
  checkoutStage="razorpay-order-create";
  const gatewayResponse=await fetch("https://api.razorpay.com/v1/orders",{method:"POST",headers:{"Authorization":"Basic "+btoa(env.RAZORPAY_KEY_ID+":"+env.RAZORPAY_KEY_SECRET),"Content-Type":"application/json"},body:JSON.stringify({amount,currency:"USD",receipt,notes:{maison_order_id:internalOrderId,product_subtotal_minor:String(subtotal),shipping_minor:String(shipping)}}),signal:AbortSignal.timeout(20000)});
  const gateway=await gatewayResponse.json();
  if(!gatewayResponse.ok||!gateway?.id||gateway.amount!==amount||gateway.currency!=="USD"){await env.DB.prepare("UPDATE checkout_idempotency_requests SET state='failed',updated_at=CURRENT_TIMESTAMP WHERE idempotency_key=?").bind(idempotencyKey).run();return json({error:"Razorpay could not prepare this payment. No payment has been taken."},502)}
  checkoutStage="order-write";
  await env.DB.prepare(`INSERT INTO orders(order_id,razorpay_order_id,customer_name,customer_email,customer_phone,address_line1,address_line2,city,state_region,postal_code,country_code,amount_minor,currency,items_json,payment_status,fulfilment_status,refund_status,shipping_minor,checkout_idempotency_key)
   VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,'created','pending','none',?,?)`).bind(internalOrderId,gateway.id,customer.name,customer.email,customer.phone,customer.address1,customer.address2||null,customer.city,customer.region||null,customer.postal,customer.country,amount,"USD",JSON.stringify(items),shipping,idempotencyKey).run();
  checkoutStage="idempotency-finalize";
  await env.DB.prepare("UPDATE checkout_idempotency_requests SET state='created',order_id=?,razorpay_order_id=?,updated_at=CURRENT_TIMESTAMP WHERE idempotency_key=?").bind(internalOrderId,gateway.id,idempotencyKey).run();
  return json({ok:true,order_id:gateway.id,amount,currency:"USD",key_id:env.RAZORPAY_KEY_ID,product_subtotal:subtotal,shipping});
 }catch(error){
  // The order ID is never returned to the browser unless both the order row and
  // idempotency record are saved. Mark this unexposed attempt failed so a
  // deliberate retry can use a fresh idempotency key instead of getting stuck.
  try{
   if(ownsProcessingClaim)await env.DB.prepare("UPDATE checkout_idempotency_requests SET state='failed',updated_at=CURRENT_TIMESTAMP WHERE idempotency_key=? AND state='processing'").bind(idempotencyKey).run();
  }catch(markError){
   console.error("Maison Evrand checkout recovery update failed", {stage:checkoutStage,errorName:markError?.name||"UnknownError"});
  }
  console.error("Maison Evrand checkout preparation failed", {
   stage:checkoutStage,
   errorName:error?.name||"UnknownError",
   errorMessage:clean(error?.message,180)||"No error message"
  });
  return json({error:"Secure checkout could not be prepared. No payment window was opened. Please try once more; if this continues, contact customer support."},503);
 }
}