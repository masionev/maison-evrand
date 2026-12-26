const CATALOG = {
  "suit-001": { name: "Signature Tailored Suit", price: 17999, sizes: new Set(["S","M","L","XL","2XL","3XL","4XL"]) },
  "blazer-001": { name: "European Blazer", price: 11999, sizes: new Set(["XS","S","M","L","XL","2XL","3XL","4XL","5XL"]) },
  "trouser-001": { name: "Signature Tailored Trousers", price: 8499, sizes: new Set(["2XS","XS","S","M","L","XL","2XL","3XL","4XL"]) },
};
const COLOURS = new Set(["Black", "Midnight Navy", "Charcoal"]);
const COUNTRIES = new Set(["US","GB","CH","NO","IS","AT","BE","BG","HR","CY","CZ","DK","EE","FI","FR","DE","GR","HU","IE","IT","LV","LT","LU","MT","NL","PL","PT","RO","SK","SI","ES","SE"]);
const json = (data,status=200) => new Response(JSON.stringify(data),{status,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"}});
const clean = (value,max) => typeof value==="string" ? value.trim().slice(0,max) : "";
async function hashIp(value) {
  const digest=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,"0")).join("");
}
export async function onRequestPost({request,env}) {
  // Live checkout is intentionally dormant until the owner explicitly enables it
  // in the Preview environment after reviewing the complete storefront.
  if (env.CF_PAGES_BRANCH!=="cloudflare-preview" ||
      env.PAYMENTS_ENABLED!=="immediate-checkout-enabled" ||
      env.DIRECT_CHECKOUT_ENABLED!=="true" ||
      !env.RAZORPAY_KEY_ID?.startsWith("rzp_live_") ||
      !env.RAZORPAY_KEY_SECRET) {
    return json({error:"Immediate live checkout is not activated. This Preview build is being prepared; no payment has been attempted."},403);
  }
  const origin=request.headers.get("Origin");
  if(!origin||origin!==new URL(request.url).origin) return json({error:"Request origin could not be verified."},403);
  if(!env.DB) return json({error:"Secure checkout is not configured. Please contact customer support."},503);
  if(!request.headers.get("content-type")?.includes("application/json")) return json({error:"Send checkout details as JSON."},415);
  const clientIp=request.headers.get("CF-Connecting-IP")||"unknown";
  const ipHash=await hashIp(clientIp);
  try {
    await env.DB.prepare("DELETE FROM checkout_rate_limits WHERE created_at < datetime('now','-1 day')").run();
    const recent=await env.DB.prepare("SELECT COUNT(*) AS attempts FROM checkout_rate_limits WHERE ip_hash=? AND created_at>=datetime('now','-15 minutes')").bind(ipHash).first();
    if((recent?.attempts||0)>=8) return json({error:"Too many checkout attempts. Please wait a few minutes or contact support."},429);
    await env.DB.prepare("INSERT INTO checkout_rate_limits (ip_hash) VALUES (?)").bind(ipHash).run();
  } catch { return json({error:"Secure checkout protection is temporarily unavailable. Please try again later."},503); }
  const raw=await request.text();
  if(raw.length>16000) return json({error:"Checkout details are too large."},413);
  let body; try { body=JSON.parse(raw); } catch { return json({error:"Please check your checkout details."},400); }
  const customer={
    name:clean(body?.customer?.name,100), email:clean(body?.customer?.email,254).toLowerCase(),
    phone:clean(body?.customer?.phone,30), address1:clean(body?.customer?.address1,150),
    address2:clean(body?.customer?.address2,150), city:clean(body?.customer?.city,100),
    region:clean(body?.customer?.region,100), postal:clean(body?.customer?.postal,30),
    country:clean(body?.customer?.country,2).toUpperCase(),
  };
  if(customer.name.length<2||!/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(customer.email)||
     customer.phone.length<7||customer.address1.length<3||customer.city.length<2||
     customer.postal.length<2||!COUNTRIES.has(customer.country)) {
    return json({error:"Enter a valid name, email, phone number and complete delivery address in a supported US or European country."},400);
  }
  if(!Array.isArray(body.items)||body.items.length<1||body.items.length>10) return json({error:"Your shopping bag is empty or invalid."},400);
  let subtotal=0, shipping=0;
  const items=[];
  for(const line of body.items) {
    const product=CATALOG[line?.productId], size=clean(line?.size,5), colour=clean(line?.colour,30), quantity=Number(line?.quantity);
    if(!product||!product.sizes.has(size)||!COLOURS.has(colour)||!Number.isInteger(quantity)||quantity<1||quantity>10)
      return json({error:"One or more items in your bag are invalid. Please return to your bag and review them."},400);
    let rate;
    try {
      rate=await env.DB.prepare(`SELECT first_item_minor,additional_item_minor FROM shipping_rate_matrix
        WHERE country_code=? AND product_id=? AND size=? AND currency='USD' AND verified=1 AND active=1`)
        .bind(customer.country,line.productId,size).first();
    } catch { return json({error:"Verified shipping rates are not available yet. No payment has been attempted."},503); }
    if(!rate) return json({error:"A verified shipping rate is not available for "+product.name+" size "+size+" in your destination. No payment can be taken yet."},409);
    const unitSubtotal=product.price*quantity;
    const lineShipping=rate.first_item_minor+rate.additional_item_minor*(quantity-1);
    subtotal+=unitSubtotal; shipping+=lineShipping;
    items.push({productId:line.productId,name:product.name,size,colour,quantity,unitPriceMinor:product.price,shippingMinor:lineShipping});
  }
  const amount=subtotal+shipping;
  if(!Number.isSafeInteger(amount)||amount<=0||amount>3000000) return json({error:"The verified order total is outside the permitted range."},422);
  const internalOrderId="ME-"+crypto.randomUUID().toUpperCase();
  const receipt="ME"+crypto.randomUUID().replace(/-/g,"").slice(0,32);
  const itemsSummary=items.map(item=>item.name+" / "+item.size+" / "+item.colour+" × "+item.quantity).join("; ").slice(0,256);
  const deliveryAddress=[customer.address1,customer.address2].filter(Boolean).join(", ").slice(0,256);
  const razorpayNotes={
    maison_order_reference:internalOrderId,
    customer_name:customer.name.slice(0,256),
    customer_email:customer.email.slice(0,256),
    customer_phone:customer.phone.slice(0,256),
    delivery_address:deliveryAddress,
    delivery_city:customer.city.slice(0,256),
    delivery_region:customer.region.slice(0,256),
    delivery_postal_code:customer.postal.slice(0,256),
    delivery_country:customer.country,
    items_summary:itemsSummary,
    items_subtotal_minor:String(subtotal),
    delivery_charge_minor:String(shipping),
    total_minor:String(amount),
  };
  try {
    const gatewayResponse=await fetch("https://api.razorpay.com/v1/orders",{
      method:"POST",
      headers:{"Authorization":"Basic "+btoa(env.RAZORPAY_KEY_ID+":"+env.RAZORPAY_KEY_SECRET),"Content-Type":"application/json"},
      body:JSON.stringify({amount,currency:"USD",receipt,notes:razorpayNotes}),
      signal:AbortSignal.timeout(20000),
    });
    const gatewayOrder=await gatewayResponse.json().catch(()=>({}));
    if(!gatewayResponse.ok||!gatewayOrder?.id||gatewayOrder.amount!==amount||gatewayOrder.currency!=="USD")
      return json({error:"Razorpay could not prepare this order. No payment has been taken. Please try again or contact support."},502);
    await env.DB.prepare(`INSERT INTO orders (
      order_id,razorpay_order_id,customer_name,customer_email,customer_phone,
      address_line1,address_line2,city,state_region,postal_code,country_code,
      amount_minor,currency,items_json,confirmation_due_at,payment_status,fulfilment_status,refund_status
    ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,datetime('now','+48 hours'),'created','pending','none')`)
      .bind(internalOrderId,gatewayOrder.id,customer.name,customer.email,customer.phone,
        customer.address1,customer.address2||null,customer.city,customer.region||null,
        customer.postal,customer.country,amount,"USD",JSON.stringify(items)).run();
    return json({ok:true,order_id:gatewayOrder.id,amount,currency:"USD",key_id:env.RAZORPAY_KEY_ID,
      subtotal_minor:subtotal,shipping_minor:shipping,order_reference:internalOrderId},201);
  } catch {
    return json({error:"We could not safely save this order. No payment should be attempted. Please contact customer support."},503);
  }
}
