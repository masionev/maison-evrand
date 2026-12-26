"use client";

import { useEffect, useState } from "react";

type CurrencyState = { code: string; rate: number; ready: boolean };

const COUNTRY_CURRENCY: Record<string, string> = {
  US: "USD", GB: "GBP", IN: "INR", CA: "CAD", AU: "AUD", NZ: "NZD",
  CH: "CHF", JP: "JPY", CN: "CNY", SG: "SGD", HK: "HKD", AE: "AED",
  SA: "SAR", ZA: "ZAR", BR: "BRL", MX: "MXN", KR: "KRW", TR: "TRY",
  NO: "NOK", SE: "SEK", DK: "DKK", PL: "PLN", CZ: "CZK", HU: "HUF",
  RO: "RON", BG: "EUR", TH: "THB", MY: "MYR", ID: "IDR", PH: "PHP",
  VN: "VND", IL: "ILS", QA: "QAR", KW: "KWD", BH: "BHD", OM: "OMR",
  AR: "ARS", CL: "CLP", CO: "COP", PE: "PEN", UY: "UYU", PY: "PYG", BO: "BOB",
  CR: "CRC", PA: "PAB", DO: "DOP", GT: "GTQ", HN: "HNL", SV: "USD", NI: "NIO",
  PK: "PKR", BD: "BDT", LK: "LKR", NP: "NPR", MM: "MMK", KH: "KHR", LA: "LAK",
  KZ: "KZT", UZ: "UZS", GE: "GEL", AM: "AMD", AZ: "AZN", UA: "UAH", RS: "RSD",
  BA: "BAM", MK: "MKD", AL: "ALL", MD: "MDL", IS: "ISK", BY: "BYN", IR: "IRR", IQ: "IQD", LY: "LYD", SD: "SDG", AF: "AFN", BT: "BTN", MV: "MVR", BN: "BND", TW: "TWD", MO: "MOP",
  EG: "EGP", MA: "MAD", TN: "TND", NG: "NGN", KE: "KES", GH: "GHS", UG: "UGX",
  TZ: "TZS", RW: "RWF", ET: "ETB", MU: "MUR", SC: "SCR", ZM: "ZMW", BW: "BWP",
  NA: "NAD", AO: "AOA", MZ: "MZN", SN: "XOF", CI: "XOF", CM: "XAF",
  JM: "JMD", TT: "TTD", BB: "BBD", BS: "BSD", BZ: "BZD", FJ: "FJD", PG: "PGK",
  WS: "WST", TO: "TOP", VU: "VUV", MN: "MNT",
  EU: "EUR", FR: "EUR", DE: "EUR", IT: "EUR", ES: "EUR", NL: "EUR",
  BE: "EUR", IE: "EUR", PT: "EUR", AT: "EUR", FI: "EUR", GR: "EUR",
  LU: "EUR", LT: "EUR", LV: "EUR", EE: "EUR", SK: "EUR", SI: "EUR",
  CY: "EUR", MT: "EUR", HR: "EUR",
};

let cachedCurrency: CurrencyState | null = null;
let currencyRequest: Promise<CurrencyState> | null = null;

async function detectCurrency(): Promise<CurrencyState> {
  if (cachedCurrency) return cachedCurrency;
  if (currencyRequest) return currencyRequest;
  currencyRequest = (async () => {
    let code = "USD";
    try {
      const geoResponse = await fetch("/api/currency-country", { cache: "no-store" });
      if (geoResponse.ok) {
        const geo = await geoResponse.json() as { country?: string };
        const country = String(geo.country || "").toUpperCase();
        const candidate = COUNTRY_CURRENCY[country] || "";
        if (/^[A-Z]{3}$/.test(candidate)) code = candidate;
      }
    } catch { /* Keep the reliable USD fallback when location lookup is unavailable. */ }

    if (code === "USD") {
      cachedCurrency = { code, rate: 1, ready: true };
      return cachedCurrency;
    }

    try {
      const ratesResponse = await fetch("https://open.er-api.com/v6/latest/USD", { cache: "force-cache" });
      if (!ratesResponse.ok) throw new Error("Exchange rates unavailable");
      const ratesData = await ratesResponse.json() as { result?: string; rates?: Record<string, number> };
      const rate = Number(ratesData.rates?.[code]);
      if (ratesData.result !== "success" || !Number.isFinite(rate) || rate <= 0) throw new Error("Currency rate unavailable");
      cachedCurrency = { code, rate, ready: true };
      return cachedCurrency;
    } catch {
      cachedCurrency = { code: "USD", rate: 1, ready: true };
      return cachedCurrency;
    }
  })();
  try { return await currencyRequest; }
  finally { currencyRequest = null; }
}

export default function CurrencyPrice({ amount, className = "" }: { amount: number; className?: string }) {
  const [currency, setCurrency] = useState<CurrencyState>({ code: "USD", rate: 1, ready: false });

  useEffect(() => {
    let active = true;
    detectCurrency().then(value => { if (active) setCurrency(value); });
    return () => { active = false; };
  }, []);

  let symbol = "$";
  let numeric = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 }).format(amount);
  try {
    const formatter = new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: currency.code,
      currencyDisplay: "narrowSymbol",
      maximumFractionDigits: ["JPY", "KRW", "VND"].includes(currency.code) ? 0 : 2,
    });
    const parts = formatter.formatToParts(amount * currency.rate);
    symbol = parts.find(part => part.type === "currency")?.value || symbol;
    numeric = parts
      .filter(part => part.type !== "currency" && part.type !== "literal")
      .map(part => part.value)
      .join("");
  } catch { /* Keep the USD fallback if a browser lacks a currency formatter. */ }

  return (
    <span className={className}>
      {symbol}{numeric}
      {currency.code !== "USD" && <span className="ml-1 text-[0.72em] tracking-normal">{currency.code}</span>}
    </span>
  );
}
