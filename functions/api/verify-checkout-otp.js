const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"}});
const clean=(v,n)=>typeof v==="string"?v.trim().slice(0,n):"";
async function sha(value){const d=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(value));return Array.from(new Uint8Array(d),b=>b.toString(16).padStart(2,"0")).join("");}
export async function onRequestPost({request,env}){
 const origin=request.headers.get("Origin");if(!origin||origin!==new URL(request.url).origin)return json({error:"Request origin could not be verified."},403);
 if(!env.DB||!env.RESEND_API_KEY)return json({error:"Email verification is not configured. Please contact support."},503);
 let body;try{body=await request.json()}catch{return json({error:"Enter your verification code."},400)}
 const email=clean(body.email,254).toLowerCase(),code=clean(body.code,6);
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||!/^\d{6}$/.test(code))return json({error:"Enter the six-digit code sent to your email."},400);
 try{
  const row=await env.DB.prepare("SELECT code_hash,expires_at,attempts,used_at FROM checkout_email_otps WHERE email=?").bind(email).first();
  if(!row||row.used_at)return json({error:"Request a new email verification code."},400);
  if(Date.parse(row.expires_at.replace(" ","T")+"Z")<Date.now())return json({error:"That code has expired. Request a new one."},400);
  if(row.attempts>=5)return json({error:"Too many incorrect attempts. Request a new code."},429);
  const expected=await sha(env.RESEND_API_KEY+"|"+email+"|"+code);
  if(expected!==row.code_hash){await env.DB.prepare("UPDATE checkout_email_otps SET attempts=attempts+1,updated_at=CURRENT_TIMESTAMP WHERE email=?").bind(email).run();return json({error:"That code is incorrect. Please try again."},400)}
  await env.DB.prepare("UPDATE checkout_email_otps SET verified_at=CURRENT_TIMESTAMP,updated_at=CURRENT_TIMESTAMP WHERE email=?").bind(email).run();
  return json({ok:true,message:"Email verified. Continue to secure checkout."});
 }catch{return json({error:"We could not verify your code. Please try again."},503)}
}