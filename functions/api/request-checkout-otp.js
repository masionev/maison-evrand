const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"}});
const clean=(v,n)=>typeof v==="string"?v.trim().slice(0,n):"";
const emailPattern=/^[^\s@]+@[^\s@]+\.[^\s@]+$/;
async function sha(value){const d=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(value));return Array.from(new Uint8Array(d),b=>b.toString(16).padStart(2,"0")).join("");}
export async function onRequestPost({request,env}){
 const origin=request.headers.get("Origin");if(!origin||origin!==new URL(request.url).origin)return json({error:"Request origin could not be verified."},403);
 const missing=[];
 if(!env.DB)missing.push("DB");
 if(!env.RESEND_API_KEY)missing.push("RESEND_API_KEY");
 if(!env.RESEND_FROM_EMAIL)missing.push("RESEND_FROM_EMAIL");
 if(missing.length){
  const preview=env.CF_PAGES_BRANCH==="cloudflare-development";
  return json({error:preview?"Preview configuration is missing required settings: "+missing.join(", ")+".":"Email verification is not configured yet. Please contact support."},503);
 }
 if(!request.headers.get("content-type")?.includes("application/json"))return json({error:"Send the email as JSON."},415);
 let body;try{body=await request.json()}catch{return json({error:"Enter a valid email address."},400)}
 const email=clean(body.email,254).toLowerCase();if(!emailPattern.test(email))return json({error:"Enter a valid email address."},400);
 const ip=request.headers.get("CF-Connecting-IP");if(!ip)return json({error:"Could not verify this request."},400);
 const ipHash=await sha(ip);
 try{
  const prior=await env.DB.prepare("SELECT last_sent_at FROM checkout_email_otps WHERE email=?").bind(email).first();
  if(prior&&Date.now()-Date.parse(prior.last_sent_at.replace(" ","T")+"Z")<30000)return json({error:"Please wait 30 seconds before requesting another code."},429);
  const limits=await env.DB.prepare("SELECT COUNT(*) AS n FROM checkout_email_otp_limits WHERE email=? AND created_at>=datetime('now','-1 hour')").bind(email).first();
  const ipLimits=await env.DB.prepare("SELECT COUNT(*) AS n FROM checkout_email_otp_limits WHERE ip_hash=? AND created_at>=datetime('now','-1 hour')").bind(ipHash).first();
  if((limits?.n||0)>=5||(ipLimits?.n||0)>=20)return json({error:"Too many verification requests. Please try again later."},429);
  await env.DB.prepare("INSERT INTO checkout_email_otp_limits(email,ip_hash) VALUES(?,?)").bind(email,ipHash).run();
  const code=String(crypto.getRandomValues(new Uint32Array(1))[0]%1000000).padStart(6,"0");
  const codeHash=await sha(env.RESEND_API_KEY+"|"+email+"|"+code);
  const expires=new Date(Date.now()+10*60*1000).toISOString().replace("T"," ").slice(0,19);
  await env.DB.prepare("INSERT INTO checkout_email_otps(email,code_hash,expires_at,attempts,verified_at,used_at,last_sent_at,updated_at) VALUES(?,?,?,0,NULL,NULL,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP) ON CONFLICT(email) DO UPDATE SET code_hash=excluded.code_hash,expires_at=excluded.expires_at,attempts=0,verified_at=NULL,used_at=NULL,last_sent_at=CURRENT_TIMESTAMP,updated_at=CURRENT_TIMESTAMP").bind(email,codeHash,expires).run();
  const html='<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#222;line-height:1.6"><h1 style="font-family:Georgia,serif">Maison Évrand</h1><p>Use this code to verify your email address for checkout:</p><p style="font-size:32px;letter-spacing:8px;font-weight:bold">'+code+'</p><p>This code expires in 10 minutes. If you did not request it, you can ignore this email.</p></div>';
  const send=await fetch("https://api.resend.com/emails",{method:"POST",headers:{"Authorization":"Bearer "+env.RESEND_API_KEY,"Content-Type":"application/json","Idempotency-Key":"maison-evrand-email-otp-"+crypto.randomUUID()},body:JSON.stringify({from:env.RESEND_FROM_EMAIL,to:[email],reply_to:"maison.evrand.support@gmail.com",subject:"Verify your email for Maison Évrand checkout",html}),signal:AbortSignal.timeout(15000)});
  if(!send.ok){
   let provider={};try{provider=await send.json()}catch{}
   const providerMessage=clean(provider.message,300),providerName=clean(provider.name,100);
   await env.DB.prepare("DELETE FROM checkout_email_otps WHERE email=?").bind(email).run();
   let error="Email provider rejected the message (HTTP "+send.status+").";
   const detail=(providerName+" "+providerMessage).toLowerCase();
   if(/testing|only.*own email|verified email address/.test(detail))error="Resend is still in testing mode. Verify the sending domain in Resend and use a sender address on that verified domain.";
   else if(/domain.*not verified|not verified.*domain/.test(detail))error="The sending domain is not verified in Resend. Complete its domain verification, then retry.";
   else if(/api key|unauthorized|forbidden/.test(detail))error="Resend rejected the API key or its permissions. Check the Preview RESEND_API_KEY.";
   else if(/rate limit|too many requests/.test(detail))error="Resend rate limit reached. Wait a little and retry.";
   else if(providerMessage)error="Resend error: "+providerMessage.slice(0,220);
   return json({error,provider_status:send.status},502);
  }
  return json({ok:true,message:"A verification code has been sent. It expires in 10 minutes."});
 }catch{return json({error:"Email verification is temporarily unavailable. Please try again."},503)}
}