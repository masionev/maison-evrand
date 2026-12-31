"use client";

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

type CurrencyState={country:string;currency:string;rate:number;ready:boolean};
const CurrencyContext=createContext<CurrencyState>({country:"US",currency:"USD",rate:1,ready:false});
const LOCALE_BY_COUNTRY:Record<string,string>={US:"en-US",GB:"en-GB",CH:"de-CH",NO:"nb-NO",IS:"is-IS",AT:"de-AT",BE:"fr-BE",BG:"bg-BG",HR:"hr-HR",CY:"el-CY",EE:"et-EE",FI:"fi-FI",FR:"fr-FR",DE:"de-DE",GR:"el-GR",IE:"en-IE",IT:"it-IT",LV:"lv-LV",LT:"lt-LT",LU:"fr-LU",MT:"mt-MT",NL:"nl-NL",PT:"pt-PT",SK:"sk-SK",SI:"sl-SI",ES:"es-ES",CZ:"cs-CZ",DK:"da-DK",HU:"hu-HU",PL:"pl-PL",RO:"ro-RO",SE:"sv-SE"};

export function CurrencyProvider({children}:{children:ReactNode}) {
  const [state,setState]=useState<CurrencyState>({country:"US",currency:"USD",rate:1,ready:false});
  useEffect(()=>{
    let active=true;
    fetch("/api/currency",{cache:"no-store"})
      .then(response=>response.ok?response.json():Promise.reject(new Error("Currency lookup failed")))
      .then(data=>{if(active)setState({country:typeof data.country==="string"?data.country:"US",currency:typeof data.currency==="string"?data.currency:"USD",rate:Number.isFinite(Number(data.rate))&&Number(data.rate)>0?Number(data.rate):1,ready:true});})
      .catch(()=>{if(active)setState({country:"US",currency:"USD",rate:1,ready:true});});
    return ()=>{active=false;};
  },[]);
  return <CurrencyContext.Provider value={state}>{children}</CurrencyContext.Provider>;
}

export function useCurrency() {
  const {country,currency,rate,ready}=useContext(CurrencyContext);
  const formatPrice=(usd:number)=>{
    if(!ready)return "…";
    const amount=currency==="USD"?usd:usd*rate;
    return new Intl.NumberFormat(LOCALE_BY_COUNTRY[country]||"en-US",{style:"currency",currency,maximumFractionDigits:2}).format(amount);
  };
  return useMemo(()=>({country,currency,rate,ready,formatPrice}),[country,currency,rate,ready]);
}
