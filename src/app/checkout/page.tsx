"use client";

import Link from "next/link";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { CartLine, money, products } from "@/lib/store";
import StoreHeader from "@/components/StoreHeader";

const BAG_KEY = "maison-evrand-enquiry-bag";
const COLOURS = ["Black", "Midnight Navy", "Charcoal"];
const COUNTRIES = [
  ["US","United States"],["GB","United Kingdom"],["CH","Switzerland"],["NO","Norway"],["IS","Iceland"],["AT","Austria"],["BE","Belgium"],["BG","Bulgaria"],
  ["HR","Croatia"],["CY","Cyprus"],["CZ","Czechia"],["DK","Denmark"],["EE","Estonia"],["FI","Finland"],["FR","France"],["DE","Germany"],
  ["GR","Greece"],["HU","Hungary"],["IE","Ireland"],["IT","Italy"],["LV","Latvia"],["LT","Lithuania"],["LU","Luxembourg"],["MT","Malta"],
  ["NL","Netherlands"],["PL","Poland"],["PT","Portugal"],["RO","Romania"],["SK","Slovakia"],["SI","Slovenia"],["ES","Spain"],["SE","Sweden"],
] as const;
type Customer = {name:string;email:string;phone:string;address1:string;address2:string;city:string;region:string;postal:string;country:string};
type Quote = {ok?:boolean;quote_available?:boolean;country?:string;currency?:string;subtotal_minor?:number;shipping_minor?:number;total_minor?:number;message?:string;missing?:Array<{product_id:string;size:string}>;error?:string};
const initialCustomer:Customer={name:"",email:"",phone:"",address1:"",address2:"",city:"",region:"",postal:"",country:"US"};

declare global { interface Window { Razorpay?: new (options:Record<string,unknown>)=>{open:()=>void;on:(event:string,callback:(response:any)=>void)=>void}; } }

function normaliseBag(value:unknown):CartLine[] {
  if(!Array.isArray(value)) return [];
  const merged=new Map<string,CartLine>();
  for(const raw of value) {
    if(!raw||typeof raw!=="object") continue;
    const line=raw as Partial<CartLine>;
    const product=products.find(item=>item.id===line.productId);
    if(!product||typeof line.size!=="string"||!product.sizes.includes(line.size)||typeof line.colour!=="string"||!COLOURS.includes(line.colour)) continue;
    const quantity=Number(line.quantity);
    if(!Number.isInteger(quantity)||quantity<1) continue;
    const key=[product.id,line.size,line.colour].join("|"), previous=merged.get(key);
    merged.set(key,{productId:product.id,size:line.size,colour:line.colour,quantity:Math.min(10,(previous?.quantity||0)+quantity)});
  }
  return Array.from(merged.values());
}
function loadRazorpay():Promise<boolean> {
  if(window.Razorpay) return Promise.resolve(true);
  return new Promise(resolve=>{
    const existing=document.querySelector<HTMLScriptElement>('script[data-razorpay-checkout="true"]');
    if(existing){existing.addEventListener("load",()=>resolve(Boolean(window.Razorpay)),{once:true});existing.addEventListener("error",()=>resolve(false),{once:true});return;}
    const script=document.createElement("script");
    script.src="https://checkout.razorpay.com/v1/checkout.js";
    script.async=true; script.dataset.razorpayCheckout="true";
    script.onload=()=>resolve(Boolean(window.Razorpay)); script.onerror=()=>resolve(false);
    document.body.appendChild(script);
  });
}

export default function CheckoutPage() {
  const [lines,setLines]=useState<CartLine[]>([]);
  const [ready,setReady]=useState(false);
  const [customer,setCustomer]=useState<Customer>(initialCustomer);
  const [quote,setQuote]=useState<Quote|null>(null);
  const [quoteLoading,setQuoteLoading]=useState(false);
  const [error,setError]=useState("");
  const [submitting,setSubmitting]=useState(false);
  const [paidReference,setPaidReference]=useState("");
  const enriched=useMemo(()=>lines.map(line=>({...line,product:products.find(p=>p.id===line.productId)})).filter(line=>line.product),[lines]);
  const update=(field:keyof Customer,value:string)=>setCustomer(current=>({...current,[field]:value}));

  useEffect(()=>{
    try { const saved=JSON.parse(localStorage.getItem(BAG_KEY)||"[]"); const clean=normaliseBag(saved); setLines(clean); if(JSON.stringify(saved)!==JSON.stringify(clean)) localStorage.setItem(BAG_KEY,JSON.stringify(clean)); }
    catch { setLines([]); }
    setReady(true);
  },[]);

  useEffect(()=>{
    if(!ready||!lines.length) {setQuote(null);return;}
    const controller=new AbortController();
    const run=async()=>{
      setQuoteLoading(true);setQuote(null);
      try {
        const params=new URLSearchParams({country:customer.country,items:JSON.stringify(lines)});
        const response=await fetch("/api/shipping-quote?"+params.toString(),{cache:"no-store",signal:controller.signal});
        const data=await response.json();
        if(!response.ok) throw new Error(data.error||"We could not calculate delivery.");
        setQuote(data);
      } catch(e) {
        if(!controller.signal.aborted) setQuote({ok:false,quote_available:false,message:e instanceof Error?e.message:"Delivery pricing is temporarily unavailable."});
      } finally {if(!controller.signal.aborted)setQuoteLoading(false);}
    };
    run();
    return ()=>controller.abort();
  },[ready,lines,customer.country]);

  const submit=async(event:FormEvent<HTMLFormElement>)=>{
    event.preventDefault();
    if(submitting||paidReference) return;
    setError("");
    if(!enriched.length){setError("Your shopping bag is empty.");return;}
    if(!quote?.quote_available||!quote.total_minor){setError("A verified delivery quote is required before payment.");return;}
    setSubmitting(true);
    try {
      const response=await fetch("/api/create-order",{method:"POST",headers:{"Content-Type":"application/json","Accept":"application/json"},cache:"no-store",
        body:JSON.stringify({customer,items:enriched.map(line=>({productId:line.productId,size:line.size,colour:line.colour,quantity:line.quantity}))})});
      const data=await response.json().catch(()=>({}));
      if(!response.ok||data.ok!==true) throw new Error(data.error||"We could not prepare secure checkout.");
      if(data.amount!==quote.total_minor||data.currency!=="USD") throw new Error("The order total changed during checkout. Refresh the quote before trying again.");
      const loaded=await loadRazorpay();
      if(!loaded||!window.Razorpay) throw new Error("Secure payment checkout could not load. Your order has not been paid; please try again.");
      const checkout=new window.Razorpay({
        key:data.key_id,amount:data.amount,currency:data.currency,name:"Maison Évrand",
        description:"Modern tailoring. Timeless presence.",
        order_id:data.order_id,
        prefill:{name:customer.name,email:customer.email,contact:customer.phone},
        notes:{maison_order_reference:data.order_reference},
        theme:{color:"#22221F"},
        modal:{ondismiss:()=>setSubmitting(false)},
        handler:async(payment:any)=>{
          try {
            const verify=await fetch("/api/verify-payment",{method:"POST",headers:{"Content-Type":"application/json","Accept":"application/json"},cache:"no-store",
              body:JSON.stringify({razorpay_order_id:payment.razorpay_order_id,razorpay_payment_id:payment.razorpay_payment_id,razorpay_signature:payment.razorpay_signature})});
            const result=await verify.json().catch(()=>({}));
            if(!verify.ok||result.ok!==true) throw new Error(result.error||"Payment is not yet verified. Do not pay again; contact customer support.");
            setPaidReference(result.order_reference||data.order_reference);
            localStorage.removeItem(BAG_KEY);setLines([]);window.dispatchEvent(new Event("maison-bag-updated"));
          } catch(e) {setError(e instanceof Error?e.message:"Payment verification needs assistance.");}
          finally {setSubmitting(false);}
        },
      });
      checkout.on("payment.failed",(failure:any)=>{setError(failure?.error?.description||"Payment was not completed. You can retry from checkout.");setSubmitting(false);});
      checkout.open();
    } catch(e) {setError(e instanceof Error?e.message:"We could not prepare checkout. Please contact customer support.");setSubmitting(false);}
  };

  const subtotal=quote?.subtotal_minor;
  return <main className="min-h-screen bg-[#F3EFE7] text-[#22221F]">
    <StoreHeader/>
    <section className="mx-auto max-w-6xl px-6 py-12 md:py-20">
      <p className="text-[9px] tracking-[0.25em] text-[#A58B68]">MAISON ÉVRAND / SECURE CHECKOUT</p>
      <h1 className="mt-4 font-serif text-5xl md:text-6xl">The final details.</h1>
      <p className="mt-5 max-w-2xl text-sm leading-7 text-[#22221F]/70">A considered checkout, with destination-specific delivery pricing shown before you pay.</p>
      {!ready?<p className="mt-10 text-sm">Loading your selection…</p>:!enriched.length?<div className="mt-10 border-y border-[#C4AD89] py-10"><p>Your shopping bag is empty.</p><Link href="/#collection" className="mt-5 inline-block underline underline-offset-4">Return to the collection</Link></div>:
      paidReference?<div role="status" className="mt-10 border border-[#C4AD89] bg-[#EAE3D8] p-8"><p className="text-[9px] tracking-[0.2em]">PAYMENT CONFIRMED</p><h2 className="mt-3 font-serif text-3xl">Thank you for choosing Évrand.</h2><p className="mt-4 text-sm leading-7">Your payment has been verified and your order recorded.</p><p className="mt-3 text-sm">Order reference: <strong>{paidReference}</strong></p><p className="mt-4 text-xs leading-6">A payment receipt is sent after verification. Our team reviews supplier availability and will confirm your order by email within 24–48 hours.</p><Link href="/track-order" className="mt-6 inline-block border-b border-[#22221F] pb-2 text-[9px] tracking-[0.18em]">TRACK YOUR ORDER</Link></div>:
      <div className="mt-10 grid gap-12 lg:grid-cols-[1fr_380px]">
        <form onSubmit={submit} className="space-y-8">
          <section><h2 className="font-serif text-2xl">Contact details</h2><div className="mt-5 grid gap-5 sm:grid-cols-2">
            <label className="text-[10px] tracking-[0.12em]">FULL NAME<input required autoComplete="name" maxLength={100} value={customer.name} onChange={e=>update("name",e.target.value)} className="mt-2 w-full border-b border-[#C4AD89] bg-transparent py-3 text-sm normal-case tracking-normal outline-none"/></label>
            <label className="text-[10px] tracking-[0.12em]">EMAIL ADDRESS<input required type="email" autoComplete="email" maxLength={254} value={customer.email} onChange={e=>update("email",e.target.value)} className="mt-2 w-full border-b border-[#C4AD89] bg-transparent py-3 text-sm normal-case tracking-normal outline-none"/></label>
            <label className="text-[10px] tracking-[0.12em] sm:col-span-2">PHONE NUMBER<input required type="tel" autoComplete="tel" maxLength={30} value={customer.phone} onChange={e=>update("phone",e.target.value)} className="mt-2 w-full border-b border-[#C4AD89] bg-transparent py-3 text-sm normal-case tracking-normal outline-none"/></label>
          </div></section>
          <section className="border-t border-[#C4AD89] pt-7"><h2 className="font-serif text-2xl">Delivery address</h2><div className="mt-5 grid gap-5 sm:grid-cols-2">
            <label className="text-[10px] tracking-[0.12em] sm:col-span-2">COUNTRY<select required autoComplete="country" value={customer.country} onChange={e=>update("country",e.target.value)} className="mt-2 w-full border-b border-[#C4AD89] bg-transparent py-3 text-sm normal-case tracking-normal outline-none">{COUNTRIES.map(([code,name])=><option key={code} value={code}>{name}</option>)}</select></label>
            <label className="text-[10px] tracking-[0.12em] sm:col-span-2">ADDRESS LINE 1<input required autoComplete="address-line1" maxLength={150} value={customer.address1} onChange={e=>update("address1",e.target.value)} className="mt-2 w-full border-b border-[#C4AD89] bg-transparent py-3 text-sm normal-case tracking-normal outline-none"/></label>
            <label className="text-[10px] tracking-[0.12em] sm:col-span-2">ADDRESS LINE 2 (OPTIONAL)<input autoComplete="address-line2" maxLength={150} value={customer.address2} onChange={e=>update("address2",e.target.value)} className="mt-2 w-full border-b border-[#C4AD89] bg-transparent py-3 text-sm normal-case tracking-normal outline-none"/></label>
            <label className="text-[10px] tracking-[0.12em]">CITY<input required autoComplete="address-level2" maxLength={100} value={customer.city} onChange={e=>update("city",e.target.value)} className="mt-2 w-full border-b border-[#C4AD89] bg-transparent py-3 text-sm normal-case tracking-normal outline-none"/></label>
            <label className="text-[10px] tracking-[0.12em]">STATE / REGION<input autoComplete="address-level1" maxLength={100} value={customer.region} onChange={e=>update("region",e.target.value)} className="mt-2 w-full border-b border-[#C4AD89] bg-transparent py-3 text-sm normal-case tracking-normal outline-none"/></label>
            <label className="text-[10px] tracking-[0.12em] sm:col-span-2">POSTAL / ZIP CODE<input required autoComplete="postal-code" maxLength={30} value={customer.postal} onChange={e=>update("postal",e.target.value)} className="mt-2 w-full border-b border-[#C4AD89] bg-transparent py-3 text-sm normal-case tracking-normal outline-none"/></label>
          </div></section>
          <div className="border-t border-[#C4AD89] pt-6">
            <p className="text-xs leading-6 text-[#22221F]/65">By continuing, you agree to our <Link href="/policies/terms" className="underline">Terms</Link> and <Link href="/policies/returns" className="underline">Returns Policy</Link>. Import duties and taxes are not included unless explicitly shown.</p>
            {error&&<p role="alert" className="mt-4 border border-red-800/30 bg-red-50/60 p-4 text-sm text-red-900">{error}</p>}
            <button type="submit" disabled={submitting||quoteLoading||!quote?.quote_available||!quote.total_minor} className="mt-6 w-full bg-[#22221F] px-7 py-5 text-center text-[9px] tracking-[0.2em] text-[#F3EFE7] transition hover:bg-[#C4AD89] hover:text-[#22221F] disabled:cursor-not-allowed disabled:opacity-50">{submitting?"PREPARING SECURE CHECKOUT…":"CONTINUE TO SECURE PAYMENT"}</button>
            <p className="mt-3 text-center text-[9px] tracking-[0.12em] text-[#22221F]/50">SECURE PAYMENT BY RAZORPAY · USD</p>
          </div>
        </form>
        <aside className="h-fit border border-[#C4AD89] p-6">
          <h2 className="font-serif text-2xl">Your order</h2>
          <div className="mt-6 space-y-5">{enriched.map((line,index)=><div key={line.productId+"-"+line.size+"-"+index} className="flex justify-between gap-4 border-b border-[#C4AD89]/60 pb-4 text-sm"><div className="flex min-w-0 items-start gap-3"><img src={line.product!.colourImages[line.colour as "Black"|"Midnight Navy"|"Charcoal"]||line.product!.image} alt={line.product!.name+" in "+line.colour} className="h-16 w-12 shrink-0 object-cover"/><div><p>{line.product!.name}</p><p className="mt-1 text-xs text-[#22221F]/60">{line.size} · {line.colour} · Qty {line.quantity}</p></div></div><span className="whitespace-nowrap tabular-nums">{money(line.product!.price*line.quantity)}</span></div>)}</div>
          <div className="mt-6 grid grid-cols-[1fr_auto] gap-3 text-sm"><span>Items subtotal</span><span className="tabular-nums">{subtotal!==undefined?money(subtotal):"—"}</span></div>
          <div className="mt-3 grid grid-cols-[1fr_auto] gap-3 text-sm"><span>Delivery</span><span className="tabular-nums">{quote?.quote_available&&quote.shipping_minor!==undefined?money(quote.shipping_minor):"Pending quote"}</span></div>
          <div className="mt-4 grid grid-cols-[1fr_auto] gap-3 border-t border-[#C4AD89] pt-4 font-serif text-xl"><span>Total</span><span className="font-sans text-base font-semibold tabular-nums">{quote?.quote_available&&quote.total_minor!==undefined?money(quote.total_minor):"—"}</span></div>
          <p className="mt-4 text-xs leading-6 text-[#22221F]/60">{quoteLoading?"Calculating your delivery…":quote?.quote_available?"Delivery is calculated from the verified destination, product and size rates.":"A complete verified delivery quote is required before payment."}</p>
          {quote&&!quote.quote_available&&quote.message&&<p role="status" className="mt-3 border-l-2 border-[#C4AD89] pl-3 text-xs leading-6">{quote.message}</p>}
          <p className="mt-4 text-[10px] leading-5 text-[#22221F]/50">Taxes and import duties may be charged separately by local authorities. No unverified amount is added.</p>
          <Link href="/bag" className="mt-6 inline-block text-[9px] tracking-[0.15em] underline underline-offset-4">EDIT SHOPPING BAG</Link>
        </aside>
      </div>}
      <div className="mt-16 flex flex-wrap gap-x-6 gap-y-3 border-t border-[#C4AD89] pt-6 text-[10px] tracking-[0.12em]"><Link href="/policies/shipping" className="underline underline-offset-4">SHIPPING</Link><Link href="/policies/returns" className="underline underline-offset-4">RETURNS</Link><Link href="/policies/privacy" className="underline underline-offset-4">PRIVACY</Link><Link href="/policies/terms" className="underline underline-offset-4">TERMS</Link></div>
    </section>
  </main>;
}
