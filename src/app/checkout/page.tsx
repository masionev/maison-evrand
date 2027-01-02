"use client";

import Link from "next/link";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { CartLine, products } from "@/lib/store";
import StoreHeader from "@/components/StoreHeader";
import { PHONE_COUNTRIES } from "@/lib/phone-countries";

const BAG_KEY = "maison-evrand-enquiry-bag";
const COLOURS = ["Black", "Midnight Navy", "Charcoal"];
const COUNTRIES = [
  ["US","United States"],["GB","United Kingdom"],["CH","Switzerland"],["NO","Norway"],["IS","Iceland"],["AT","Austria"],["BE","Belgium"],["BG","Bulgaria"],
  ["HR","Croatia"],["CY","Cyprus"],["CZ","Czechia"],["DK","Denmark"],["EE","Estonia"],["FI","Finland"],["FR","France"],["DE","Germany"],
  ["GR","Greece"],["HU","Hungary"],["IE","Ireland"],["IT","Italy"],["LV","Latvia"],["LT","Lithuania"],["LU","Luxembourg"],["MT","Malta"],
  ["NL","Netherlands"],["PL","Poland"],["PT","Portugal"],["RO","Romania"],["SK","Slovakia"],["SI","Slovenia"],["ES","Spain"],["SE","Sweden"],
] as const;
type Customer={name:string;email:string;phone:string;address1:string;address2:string;city:string;region:string;postal:string;country:string};
const initialCustomer:Customer={name:"",email:"",phone:"",address1:"",address2:"",city:"",region:"",postal:"",country:"US"};
const formatUSD=(amount:number)=>new Intl.NumberFormat("en-US",{style:"currency",currency:"USD"}).format(amount);
type RazorpayOptions={
 key:string;amount:number;currency:string;name:string;description:string;order_id:string;
 prefill:{name:string;email:string;contact:string};
 theme:{color:string};
 handler:(response:{razorpay_order_id:string;razorpay_payment_id:string;razorpay_signature:string})=>void;
 modal:{ondismiss:()=>void};
};
declare global { interface Window { Razorpay?: new(options:RazorpayOptions)=>{open:()=>void}; } }

function normaliseBag(value:unknown):CartLine[]{
 if(!Array.isArray(value))return [];
 const merged=new Map<string,CartLine>();
 for(const raw of value){
  if(!raw||typeof raw!=="object")continue;
  const line=raw as Partial<CartLine>,product=products.find(item=>item.id===line.productId);
  if(!product||typeof line.size!=="string"||!product.sizes.includes(line.size)||typeof line.colour!=="string"||!COLOURS.includes(line.colour))continue;
  const quantity=Number(line.quantity);if(!Number.isInteger(quantity)||quantity<1)continue;
  const key=[product.id,line.size,line.colour].join("|"),previous=merged.get(key);
  merged.set(key,{productId:product.id,size:line.size,colour:line.colour,quantity:Math.min(10,(previous?.quantity||0)+quantity)});
 }
 return Array.from(merged.values());
}
let razorpayLoadPromise:Promise<boolean>|null=null;
function loadRazorpay():Promise<boolean>{
 if(window.Razorpay)return Promise.resolve(true);
 if(razorpayLoadPromise)return razorpayLoadPromise;
 razorpayLoadPromise=new Promise<boolean>(resolve=>{
  const existing=document.querySelector<HTMLScriptElement>('script[data-razorpay-checkout="true"]');
  if(existing)existing.remove();
  const script=document.createElement("script");
  script.src="https://checkout.razorpay.com/v1/checkout.js";
  script.async=true;
  script.dataset.razorpayCheckout="true";
  script.onload=()=>resolve(Boolean(window.Razorpay));
  script.onerror=()=>{razorpayLoadPromise=null;resolve(false);};
  document.head.appendChild(script);
 });
 return razorpayLoadPromise;
}

export default function CheckoutPage(){
 const [lines,setLines]=useState<CartLine[]>([]),[ready,setReady]=useState(false),[customer,setCustomer]=useState<Customer>(initialCustomer),[phoneCountry,setPhoneCountry]=useState("IN");
 const [error,setError]=useState(""),[submitting,setSubmitting]=useState(false),[paymentMessage,setPaymentMessage]=useState(""),[paidReference,setPaidReference]=useState("");
 const [requestKey,setRequestKey]=useState("");
 const [otpCode,setOtpCode]=useState("");
 const [otpSent,setOtpSent]=useState(false);
 const [emailVerified,setEmailVerified]=useState(false);
 const [otpBusy,setOtpBusy]=useState(false);
 const [shippingQuote,setShippingQuote]=useState<{available:boolean;product_subtotal?:number;shipping?:number;total?:number;error?:string}|null>(null);
 const [quoteLoading,setQuoteLoading]=useState(false),[quoteAttempt,setQuoteAttempt]=useState(0);
 useEffect(()=>{try{const saved=JSON.parse(localStorage.getItem(BAG_KEY)||"[]"),clean=normaliseBag(saved);setLines(clean);if(JSON.stringify(saved)!==JSON.stringify(clean))localStorage.setItem(BAG_KEY,JSON.stringify(clean));}catch{setLines([])}setReady(true);void loadRazorpay();},[]);
 const enriched=useMemo(()=>lines.map(line=>({...line,product:products.find(p=>p.id===line.productId)})).filter(line=>line.product),[lines]);
 const subtotal=enriched.reduce((sum,line)=>sum+(line.product?.price||0)*line.quantity,0);
 const paymentDisabledReason=paidReference?"Payment is already confirmed.":submitting?"Preparing your secure payment…":!emailVerified?"Verify your email address before continuing to payment.":quoteLoading?"Calculating fixed shipping…":!shippingQuote?.available?(shippingQuote?.error||"Shipping could not be calculated for this selection."):"";
 useEffect(()=>{
  if(!ready||!enriched.length){setShippingQuote(null);return;}
  let active=true;setQuoteLoading(true);setShippingQuote(null);
  fetch("/api/quote-checkout",{method:"POST",headers:{"Content-Type":"application/json","Accept":"application/json"},cache:"no-store",body:JSON.stringify({country:customer.country,items:enriched.map(line=>({productId:line.productId,size:line.size,colour:line.colour,quantity:line.quantity}))})})
   .then(async response=>{const data=await response.json();if(!response.ok||!data.available)throw new Error(data.error||"Shipping is not verified for this selection.");return data;})
   .then(data=>{if(active)setShippingQuote(data);})
   .catch(error=>{if(active)setShippingQuote({available:false,error:error instanceof Error?error.message:"Shipping could not be verified."});})
   .finally(()=>{if(active)setQuoteLoading(false);});
  return()=>{active=false;};
 },[ready,customer.country,lines,quoteAttempt]);
 const update=(field:keyof Customer,value:string)=>{setCustomer(current=>({...current,[field]:value}));setRequestKey("");setError("");if(field==="email"){setEmailVerified(false);setOtpSent(false);setOtpCode("");}};
 const requestEmailCode=async()=>{setError("");const email=customer.email.trim().toLowerCase();if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)){setError("Enter a valid email address first.");return;}setOtpBusy(true);try{const response=await fetch("/api/request-checkout-otp",{method:"POST",headers:{"Content-Type":"application/json","Accept":"application/json"},cache:"no-store",body:JSON.stringify({email})});const data=await response.json();if(!response.ok||!data.ok)throw new Error(data.error||"Could not send the verification code.");setOtpSent(true);setEmailVerified(false);setPaymentMessage(data.message||"A verification code has been sent.");}catch(e){setError(e instanceof Error?e.message:"Email verification could not be started.");}finally{setOtpBusy(false);}};
 const verifyEmailCode=async()=>{setError("");const email=customer.email.trim().toLowerCase();if(!/^\d{6}$/.test(otpCode.trim())){setError("Enter the six-digit code sent to your email.");return;}setOtpBusy(true);try{const response=await fetch("/api/verify-checkout-otp",{method:"POST",headers:{"Content-Type":"application/json","Accept":"application/json"},cache:"no-store",body:JSON.stringify({email,code:otpCode.trim()})});const data=await response.json();if(!response.ok||!data.ok)throw new Error(data.error||"Email verification failed.");setEmailVerified(true);setPaymentMessage("Email verified. Your fixed shipping total is being calculated.");}catch(e){setError(e instanceof Error?e.message:"Email verification failed.");}finally{setOtpBusy(false);}};
 const selectedPhoneCountry=PHONE_COUNTRIES.find(([code])=>code===phoneCountry)||PHONE_COUNTRIES[0];
 const internationalPhone=selectedPhoneCountry[2]+customer.phone.replace(/\D/g,"");
 const submit=async(event:FormEvent<HTMLFormElement>)=>{
  event.preventDefault();if(submitting||paidReference)return;setError("");setPaymentMessage("");
  if(!enriched.length){setError("Your shopping bag is empty.");return;}if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customer.email.trim())){setError("Enter a valid email address.");return;}if(!emailVerified){setError("Verify your email address before continuing to payment.");return;}if(!shippingQuote?.available){setError("Shipping could not be calculated for this destination. No payment has been created.");setQuoteAttempt(value=>value+1);document.getElementById("shipping-verification")?.scrollIntoView({behavior:"smooth",block:"center"});return;}
  setSubmitting(true);let key=requestKey;if(!key){key=crypto.randomUUID().replace(/-/g,"");setRequestKey(key);}
  try{
   const response=await fetch("/api/create-order",{method:"POST",headers:{"Content-Type":"application/json","Accept":"application/json","Idempotency-Key":key},cache:"no-store",body:JSON.stringify({customer:{...customer,phone:internationalPhone},items:enriched.map(line=>({productId:line.productId,size:line.size,colour:line.colour,quantity:line.quantity}))})});
   const data=await response.json();if(!response.ok||!data.ok)throw new Error(data.error||"Secure checkout could not be prepared.");
   const loaded=await loadRazorpay();if(!loaded||!window.Razorpay)throw new Error("Secure payment window could not load. Your order has not been paid. You may retry safely.");
   const razorpay=new window.Razorpay({key:data.key_id,amount:data.amount,currency:data.currency,name:"Maison Évrand",description:"USD 50 first product + USD 15 each additional product",order_id:data.order_id,prefill:{name:customer.name,email:customer.email,contact:customer.phone},theme:{color:"#22221F"},handler:async(payment)=>{
    setPaymentMessage("Payment received. Verifying securely…");
    try{const verify=await fetch("/api/verify-payment",{method:"POST",headers:{"Content-Type":"application/json","Accept":"application/json"},cache:"no-store",body:JSON.stringify(payment)});const result=await verify.json();if(!verify.ok||!result.ok)throw new Error(result.error||"Payment verification is pending. Do not pay again.");setPaidReference(result.order_reference||"");localStorage.removeItem(BAG_KEY);setPaymentMessage("Your payment is verified. An order confirmation will be sent by email.");}
    catch(e){setError(e instanceof Error?e.message:"Payment verification is pending. Do not pay again.");}
   },modal:{ondismiss:()=>setPaymentMessage("Payment window closed. No payment confirmation was received. You can retry using the same checkout details.")}});
   razorpay.open();
  }catch(e){setError(e instanceof Error?e.message:"Secure checkout could not be completed.");}finally{setSubmitting(false);}
 };
 return <main className="min-h-screen bg-[#F3EFE7] text-[#22221F]"><StoreHeader/><section className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14 md:py-20">
  <p className="text-[9px] tracking-[0.25em] text-[#C4AD89]">MAISON ÉVRAND / SECURE CHECKOUT</p><h1 className="mt-4 font-serif text-4xl md:text-6xl">Your order.</h1>
  <p className="mt-5 max-w-2xl text-sm leading-7 text-[#22221F]/70">Enter your contact and delivery details, review the verified shipping total and pay securely with Razorpay.</p>
  {!ready?<p className="mt-10 text-sm">Loading your selection…</p>:!enriched.length?<div className="mt-10 border-y border-[#C4AD89] py-10"><p className="text-sm">Your shopping bag is empty.</p><Link href="/#collection" className="mt-5 inline-block underline underline-offset-4">Return to the collection</Link></div>:<div className="mt-8 grid min-w-0 gap-8 sm:mt-10 sm:gap-10 lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-12">
   <form onSubmit={submit} className="min-w-0 space-y-7 sm:space-y-8">
    <section><h2 className="font-serif text-2xl">Contact details</h2><div className="mt-5 grid gap-5 sm:grid-cols-2">
     <label className="text-[11px] tracking-[0.1em] sm:text-xs sm:tracking-[0.12em]">FULL NAME<input required autoComplete="name" maxLength={100} value={customer.name} onChange={e=>update("name",e.target.value)} className="mt-2 w-full border-b border-[#C4AD89] bg-transparent py-3 text-sm normal-case tracking-normal outline-none"/></label>
     <div><label className="text-[11px] tracking-[0.1em] sm:text-xs sm:tracking-[0.12em]">EMAIL ADDRESS<input required type="email" autoComplete="email" maxLength={254} value={customer.email} onChange={e=>update("email",e.target.value)} className="mt-2 w-full border-b border-[#C4AD89] bg-transparent py-3 text-sm normal-case tracking-normal outline-none"/></label><div className="mt-3 flex flex-wrap items-center gap-3"><button type="button" disabled={otpBusy||emailVerified} onClick={requestEmailCode} className="min-h-10 border-b border-[#22221F] pb-1 text-[10px] font-medium tracking-[0.1em] disabled:opacity-50">{otpBusy?"PLEASE WAIT":emailVerified?"EMAIL VERIFIED":otpSent?"RESEND CODE":"SEND VERIFICATION CODE"}</button>{emailVerified&&<span className="text-xs text-green-800" role="status">Email verified</span>}</div>{otpSent&&!emailVerified&&<div className="mt-3 flex gap-2"><input aria-label="Six-digit email verification code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={otpCode} onChange={e=>setOtpCode(e.target.value.replace(/\D/g,"").slice(0,6))} placeholder="6-digit code" className="min-h-11 min-w-0 flex-1 border-b border-[#C4AD89] bg-transparent px-2 text-sm tracking-[0.2em] outline-none"/><button type="button" disabled={otpBusy||otpCode.length!==6} onClick={verifyEmailCode} className="min-h-11 border border-[#22221F] px-4 text-[10px] tracking-[0.1em] disabled:opacity-50">{otpBusy?"CHECKING":"VERIFY"}</button></div>}</div>
     <div className="sm:col-span-2"><label className="block text-[11px] tracking-[0.1em] sm:text-xs sm:tracking-[0.12em]">PHONE NUMBER</label><div className="mt-2 grid grid-cols-[minmax(118px,0.8fr)_minmax(0,2fr)] gap-3"><select aria-label="Phone country calling code" value={phoneCountry} onChange={e=>setPhoneCountry(e.target.value)} className="min-h-12 min-w-0 border-b border-[#C4AD89] bg-transparent px-1 py-3 text-sm normal-case tracking-normal outline-none">{PHONE_COUNTRIES.map(([code,name,dial])=><option key={code} value={code}>{name} ({dial})</option>)}</select><input required type="tel" inputMode="tel" autoComplete="tel-national" maxLength={20} value={customer.phone} onChange={e=>update("phone",e.target.value.replace(/[^0-9\s()-]/g,""))} placeholder="Phone number" aria-label="Phone number without country code" className="min-h-12 min-w-0 w-full border-b border-[#C4AD89] bg-transparent py-3 text-sm normal-case tracking-normal outline-none"/></div><p className="mt-2 text-[11px] text-[#22221F]/55">Your saved contact number will include {selectedPhoneCountry[2]}. Select your country code first.</p></div>
    </div></section>
    <section id="shipping-verification" className="scroll-mt-24 border-t border-[#C4AD89] pt-7"><h2 className="font-serif text-2xl">Delivery destination</h2><div className="mt-5 grid gap-5 sm:grid-cols-2">
     <label className="text-[11px] tracking-[0.1em] sm:col-span-2 sm:text-xs sm:tracking-[0.12em]">COUNTRY<select required autoComplete="country" value={customer.country} onChange={e=>update("country",e.target.value)} className="mt-2 w-full border-b border-[#C4AD89] bg-transparent py-3 text-sm normal-case tracking-normal outline-none">{COUNTRIES.map(([code,name])=><option key={code} value={code}>{name}</option>)}</select></label>
     <label className="text-[11px] tracking-[0.1em] sm:col-span-2 sm:text-xs sm:tracking-[0.12em]">ADDRESS LINE 1<input required autoComplete="address-line1" maxLength={150} value={customer.address1} onChange={e=>update("address1",e.target.value)} className="mt-2 w-full border-b border-[#C4AD89] bg-transparent py-3 text-sm normal-case tracking-normal outline-none"/></label>
     <label className="text-[11px] tracking-[0.1em] sm:col-span-2 sm:text-xs sm:tracking-[0.12em]">ADDRESS LINE 2 (OPTIONAL)<input autoComplete="address-line2" maxLength={150} value={customer.address2} onChange={e=>update("address2",e.target.value)} className="mt-2 w-full border-b border-[#C4AD89] bg-transparent py-3 text-sm normal-case tracking-normal outline-none"/></label>
     <label className="text-[11px] tracking-[0.1em] sm:text-xs sm:tracking-[0.12em]">CITY<input required autoComplete="address-level2" maxLength={100} value={customer.city} onChange={e=>update("city",e.target.value)} className="mt-2 w-full border-b border-[#C4AD89] bg-transparent py-3 text-sm normal-case tracking-normal outline-none"/></label>
     <label className="text-[11px] tracking-[0.1em] sm:text-xs sm:tracking-[0.12em]">STATE / REGION<input autoComplete="address-level1" maxLength={100} value={customer.region} onChange={e=>update("region",e.target.value)} className="mt-2 w-full border-b border-[#C4AD89] bg-transparent py-3 text-sm normal-case tracking-normal outline-none"/></label>
     <label className="text-[11px] tracking-[0.1em] sm:col-span-2 sm:text-xs sm:tracking-[0.12em]">POSTAL / ZIP CODE<input required autoComplete="postal-code" maxLength={30} value={customer.postal} onChange={e=>update("postal",e.target.value)} className="mt-2 w-full border-b border-[#C4AD89] bg-transparent py-3 text-sm normal-case tracking-normal outline-none"/></label>
    </div></section>
    <section className="border-t border-[#C4AD89] pt-7"><h2 className="font-serif text-2xl">Secure payment</h2><div className="mt-5 border border-[#C4AD89] p-4 sm:p-5">
     <p className="text-sm font-medium">Secure payment with Razorpay</p><p className="mt-2 text-xs leading-6 text-[#22221F]/65">Secure payment is processed by Razorpay. Review the product subtotal, verified shipping and final USD total before paying. Import duties, VAT/GST or other local taxes are not included unless shown in your order total. Depending on your country, customs or the delivery carrier may collect these charges separately before delivery. If we receive notice of an additional charge related to your shipment, we will contact you by email.</p>
     <p className="mt-3 text-xs leading-6 text-[#22221F]/65">Shipping is a fixed USD 50 for the first product and USD 15 for each additional product in the same order. The Signature Tailored Suit counts as one product, even though its jacket and trousers may ship separately. The same shipping rule applies to all destinations currently supported at checkout. After payment, we recheck supplier availability before placing the supplier order. If an item cannot be supplied, we arrange a full refund to your original payment method.</p>
    </div></section>
    {error&&<p role="alert" className="border border-red-800/30 bg-red-50/60 p-4 text-sm text-red-900">{error}</p>}
    {paymentMessage&&<p role="status" className="border border-[#C4AD89] p-4 text-sm leading-6">{paymentMessage}{paidReference&&<span className="block mt-2 font-medium">Order reference: {paidReference}</span>}</p>}
    {paymentDisabledReason&&<div id="payment-availability-note" role="status" aria-live="polite" className="rounded-sm border border-[#C4AD89] bg-white/40 px-4 py-3 text-xs leading-5 text-[#22221F]/80"><p>{paymentDisabledReason}</p>{shippingQuote&&!shippingQuote.available&&!quoteLoading&&<button type="button" onClick={()=>setQuoteAttempt(value=>value+1)} className="mt-3 min-h-11 touch-manipulation border-b border-[#22221F] pb-1 text-[10px] font-medium tracking-[0.1em]">RETRY SHIPPING CHECK</button>}</div>}
    <button type="submit" aria-describedby={paymentDisabledReason?"payment-availability-note":undefined} disabled={submitting||Boolean(paidReference)||!emailVerified} className="relative z-10 min-h-14 w-full touch-manipulation rounded-sm bg-[#22221F] px-4 py-4 text-center text-[11px] font-medium tracking-[0.1em] text-[#F3EFE7] transition hover:bg-[#C4AD89] hover:text-[#22221F] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#8B7658] disabled:cursor-not-allowed disabled:opacity-50 sm:px-5 sm:text-xs sm:tracking-[0.14em]">{submitting?"PREPARING SECURE PAYMENT…":paidReference?"PAYMENT CONFIRMED":!emailVerified?"VERIFY EMAIL TO CONTINUE":quoteLoading?"CHECKING SHIPPING…":!shippingQuote?.available?"RETRY SHIPPING CHECK":"CONTINUE TO SECURE PAYMENT"}</button>
   </form>
   <aside className="h-fit min-w-0 border border-[#C4AD89] p-4 sm:p-6"><h2 className="font-serif text-2xl">Order summary</h2><div className="mt-6 space-y-5">{enriched.map((line,index)=><div key={`${line.productId}-${index}`} className="flex justify-between gap-4 border-b border-[#C4AD89]/60 pb-4 text-sm"><div className="flex min-w-0 items-start gap-3"><img src={line.product!.colourImages[line.colour as "Black"|"Midnight Navy"|"Charcoal"]||line.product!.image} alt={`${line.product!.name} in ${line.colour}`} className="h-16 w-12 shrink-0 bg-[#F3EFE7] object-cover"/><div className="min-w-0"><p>{line.product!.name}</p><p className="mt-1 text-xs text-[#22221F]/60">{line.size} · {line.colour} · Qty {line.quantity}</p></div></div><span className="whitespace-nowrap tabular-nums">{formatUSD(line.product!.price*line.quantity)}</span></div>)}</div>
    <div className="mt-6 grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3 font-serif text-lg sm:text-xl"><span>Product subtotal</span><span className="whitespace-nowrap text-right font-sans text-sm font-semibold tabular-nums">{formatUSD(subtotal)}</span></div>
    <div className="mt-4 flex justify-between gap-3 text-sm"><span>Shipping</span><span className="text-right">{quoteLoading?"Checking…":shippingQuote?.available ? formatUSD((shippingQuote.shipping||0)/100) : "Not verified"}</span></div>
    <div className="mt-3 flex justify-between gap-3 border-t border-[#C4AD89] pt-4 font-serif text-xl"><span>Total</span><span className="text-right font-sans text-sm font-semibold tabular-nums">{shippingQuote?.available ? formatUSD((shippingQuote.total||0)/100) : "Unavailable"}</span></div>
    {shippingQuote?.error&&<p role="status" className="mt-3 text-xs leading-5 text-[#8B3A2B]">{shippingQuote.error}</p>}
    <div className="mt-3 flex justify-between gap-3 text-sm"><span>Taxes & duties</span><span className="text-right">Excluded if applicable</span></div>
    <p className="mt-4 text-xs leading-6 text-[#22221F]/60">Shipping is USD 50 for the first product plus USD 15 for each additional product. The same flat rule applies to all destinations currently supported at checkout. Additional import duties or local taxes may apply.</p><Link href="/bag" className="mt-6 inline-block text-[9px] tracking-[0.15em] underline underline-offset-4">EDIT SHOPPING BAG</Link>
   </aside>
  </div>}
  <div className="mt-16 flex flex-wrap gap-x-6 gap-y-3 border-t border-[#C4AD89] pt-6 text-[10px] tracking-[0.12em]"><Link href="/policies/shipping" className="underline underline-offset-4">SHIPPING</Link><Link href="/policies/returns" className="underline underline-offset-4">RETURNS</Link><Link href="/policies/privacy" className="underline underline-offset-4">PRIVACY</Link><Link href="/policies/terms" className="underline underline-offset-4">TERMS</Link></div>
 </section></main>;
}
