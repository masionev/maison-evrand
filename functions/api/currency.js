const COUNTRY_CURRENCY={
  US:"USD",GB:"GBP",CH:"CHF",NO:"NOK",IS:"ISK",
  AT:"EUR",BE:"EUR",BG:"EUR",HR:"EUR",CY:"EUR",EE:"EUR",FI:"EUR",FR:"EUR",DE:"EUR",GR:"EUR",IE:"EUR",IT:"EUR",LV:"EUR",LT:"EUR",LU:"EUR",MT:"EUR",NL:"EUR",PT:"EUR",SK:"EUR",SI:"EUR",ES:"EUR",
  CZ:"CZK",DK:"DKK",HU:"HUF",PL:"PLN",RO:"RON",SE:"SEK"
};
const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"private, no-store"}});
export async function onRequestGet({request}) {
  const country=String(request.cf?.country||"US").toUpperCase();
  const currency=COUNTRY_CURRENCY[country]||"USD";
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