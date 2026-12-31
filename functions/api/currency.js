const EUR_COUNTRIES=new Set(["AT","BE","BG","HR","CY","CZ","DE","DK","EE","ES","FI","FR","GR","HU","IE","IT","LT","LU","LV","MT","NL","PL","PT","RO","SE","SI","SK"]);
const CURRENCY_BY_COUNTRY={US:"USD",GB:"GBP",CH:"CHF",NO:"NOK",IS:"ISK"};
const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"public, max-age=900"}});
export async function onRequestGet({request}) {
  const country=String(request.cf?.country||"US").toUpperCase();
  const currency=EUR_COUNTRIES.has(country)?"EUR":(CURRENCY_BY_COUNTRY[country]||"USD");
  try {
    const response=await fetch("https://open.er-api.com/v6/latest/USD",{cf:{cacheTtl:21600,cacheEverything:true}});
    if(!response.ok) throw new Error("Exchange-rate service unavailable");
    const data=await response.json();
    const rate=Number(data?.rates?.[currency]);
    if(data?.result!=="success"||!Number.isFinite(rate)||rate<=0) throw new Error("Exchange rate unavailable");
    return json({country,currency,rate,rateDate:data.time_last_update_utc||null});
  } catch {
    return json({country,currency:"USD",rate:1,rateDate:null,fallback:true});
  }
}