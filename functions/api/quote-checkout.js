const CATALOG = {
  "suit-001": { price: 17999, sizes: new Set(["S","M","L","XL","2XL","3XL","4XL"]) },
  "blazer-001": { price: 11999, sizes: new Set(["XS","S","M","L","XL","2XL","3XL","4XL","5XL"]) },
  "trouser-001": { price: 8499, sizes: new Set(["2XS","XS","S","M","L","XL","2XL","3XL","4XL"]) },
};
const COUNTRIES = new Set(["US","GB","CH","NO","IS","AT","BE","BG","HR","CY","CZ","DK","EE","FI","FR","DE","GR","HU","IE","IT","LV","LT","LU","MT","NL","PL","PT","RO","SK","SI","ES","SE"]);
const COLOURS = new Set(["Black","Midnight Navy","Charcoal"]);
const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"}});
const clean=(v,n)=>typeof v==="string"?v.trim().slice(0,n):"";

export async function onRequestPost({request,env}) {
  const origin=request.headers.get("Origin");
  if(!origin||origin!==new URL(request.url).origin) return json({error:"Request origin could not be verified."},403);
  const raw=await request.text();
  if(raw.length>8000) return json({error:"Quote request is too large."},413);
  let body;
  try { body=JSON.parse(raw); } catch { return json({error:"Please check your delivery details."},400); }
  const country=clean(body?.country,2).toUpperCase();
  if(!COUNTRIES.has(country)) return json({error:"This delivery country is not currently supported."},400);
  if(!Array.isArray(body.items)||body.items.length<1||body.items.length>10) return json({error:"Your shopping bag is empty or contains too many items."},400);

  const items=[];
  let subtotal=0,itemCount=0;
  for(const line of body.items) {
    const product=CATALOG[line?.productId];
    const size=clean(line?.size,5);
    const colour=clean(line?.colour,30);
    const quantity=Number(line?.quantity);
    if(!product||!product.sizes.has(size)||!COLOURS.has(colour)||!Number.isInteger(quantity)||quantity<1||quantity>10)
      return json({error:"One or more items in your bag are invalid."},400);
    subtotal+=product.price*quantity;
    itemCount+=quantity;
    items.push({productId:line.productId,size,quantity});
  }
  if(!Number.isSafeInteger(subtotal)||subtotal<=0||subtotal>2000000) return json({error:"The product subtotal is outside the permitted range."},400);

  const shipping=5000+Math.max(0,itemCount-1)*1500;
  const total=subtotal+shipping;
  if(!Number.isSafeInteger(total)||total<=0||total>2000000) return json({error:"The final checkout total is outside the permitted range."},400);
  return json({available:true,currency:"USD",product_subtotal:subtotal,shipping,total,shipping_item_count:itemCount,shipping_policy:"USD 50.00 for the first product; USD 15.00 for each additional product."});
}
