"use client";

import { useState } from "react";

type GuideKind = "blazer" | "suit" | "trouser";

const guides = {
  blazer: {
    title: "European Blazer",
    sizes: ["XS", "S", "M", "L", "XL", "2XL", "3XL", "4XL", "5XL"],
    rows: [
      ["Length (in)", "28.0", "28.7", "29.5", "30.3", "31.1", "31.9", "32.7", "33.5", "34.3"],
      ["Shoulder (in)", "17.1", "18.3", "19.3", "20.3", "21.3", "22.2", "23.2", "24.2", "25.2"],
      ["Bust (in)", "38.6", "42.1", "45.3", "48.4", "51.6", "54.7", "57.9", "61.0", "64.2"],
      ["Sleeve (in)", "23.6", "24.2", "24.8", "25.4", "26.0", "26.6", "27.2", "27.8", "28.3"],
      ["Length (cm)", "71", "73", "75", "77", "79", "81", "83"],
      ["Shoulder (cm)", "43.5", "46.5", "49", "51.5", "54", "56.5", "59", "61.5", "64"],
      ["Bust (cm)", "98", "107", "115", "123", "131", "139", "147", "155", "163"],
      ["Sleeve (cm)", "60", "61.5", "63", "64.5", "66", "67.5", "69"],
    ],
    note: "Measurements are taken with the garment laid flat. Actual product measurements may vary by up to 5 cm.",
  },
  suit: {
    title: "Signature Tailored Suit — Jacket",
    sizes: ["S", "M", "L", "XL", "2XL", "3XL", "4XL"],
    rows: [
      ["Length (cm)", "71", "73", "75", "77", "79", "81", "83", "85", "87"],
      ["Shoulder (cm)", "44", "46.5", "49", "51.5", "54", "56.5", "59"],
      ["Bust (cm)", "99", "107", "115", "123", "131", "139", "147"],
      ["Sleeve (cm)", "60", "61.5", "63", "64.5", "66", "67.5", "69", "70.5", "72"],
    ],
    note: "This supplier chart provides jacket measurements only. Trouser measurements are not included in this suit chart. Measurements may vary by up to 5 cm.",
  },
  trouser: {
    title: "Signature Tailored Trousers",
    sizes: ["2XS", "XS", "S", "M", "L", "XL", "2XL", "3XL", "4XL"],
    rows: [
      ["Length (in)", "39.8", "40.6", "41.3", "42.1", "42.9", "43.7", "44.5", "45.3", "46.1"],
      ["Waist (in)", "28.3", "29.9", "31.5", "33.1", "35.0", "37.0", "39.4", "41.7", "44.1"],
      ["Hip (in)", "38.6", "40.2", "41.7", "43.3", "45.3", "47.2", "49.6", "52.0", "54.3"],
      ["Length (cm)", "101", "103", "105", "107", "109", "111", "113", "115", "117"],
      ["Waist (cm)", "72", "76", "80", "84", "89", "94", "100", "106", "112"],
      ["Hip (cm)", "98", "102", "106", "110", "115", "120", "126", "132", "138"],
    ],
    note: "Manual measurements may vary by 1–2 cm. Please compare your measurements carefully before selecting a size.",
  },
} satisfies Record<GuideKind, { title: string; sizes: string[]; rows: string[][]; note: string }>;

function MeasurementIllustration({ kind }: { kind: GuideKind }) {
  if (kind === "trouser") return (
    <svg viewBox="0 0 260 300" role="img" aria-label="Trouser measurement diagram showing waist, hip and length" className="mx-auto h-56 w-full max-w-xs">
      <g fill="none" stroke="#292824" strokeWidth="2.2" strokeLinejoin="round">
        <path d="M75 25 Q130 34 185 25 L197 275 L145 275 L130 120 L115 275 L63 275 Z" />
        <path d="M75 25 L185 25 M77 43 Q130 52 183 43 M130 34 L130 120" />
        <path d="M78 43 L63 275 M182 43 L197 275" strokeWidth="1"/>
      </g>
      <g stroke="#C58B43" strokeWidth="1.8" fill="none"><path d="M75 12 H185 M75 7 V20 M185 7 V20"/><path d="M63 72 H197 M63 66 V78 M197 66 V78"/><path d="M215 25 V275 M209 25 H221 M209 275 H221"/></g>
      <g fill="#A66B2E" fontSize="12" fontWeight="600"><text x="130" y="10" textAnchor="middle">Waist</text><text x="130" y="65" textAnchor="middle">Hip</text><text x="225" y="154" transform="rotate(90 225 154)" textAnchor="middle">Length</text></g>
    </svg>
  );
  return (
    <svg viewBox="0 0 300 280" role="img" aria-label={kind === "suit" ? "Suit jacket measurement diagram" : "Blazer measurement diagram"} className="mx-auto h-56 w-full max-w-xs">
      <g fill="none" stroke="#292824" strokeWidth="2.2" strokeLinejoin="round">
        <path d="M102 30 L70 45 L35 75 L16 250 L65 258 L88 112 L83 270 L217 270 L212 112 L235 258 L284 250 L265 75 L230 45 L198 30 L178 16 L122 16 Z"/>
        <path d="M102 30 L130 82 L150 132 L170 82 L198 30 M122 16 L130 82 L150 132 L170 82 L178 16 M150 132 V270 M88 112 L110 120 M212 112 L190 120" strokeWidth="1.4"/>
        <path d="M88 210 L126 214 L126 232 L85 230 M212 210 L174 214 L174 232 L215 230" strokeWidth="1.4"/>
        <path d="M142 165 H158 M142 190 H158" strokeWidth="2"/>
      </g>
      <g stroke="#C58B43" strokeWidth="1.8" fill="none"><path d="M70 7 H230 M70 2 V18 M230 2 V18"/><path d="M35 145 H265 M35 139 V151 M265 139 V151"/><path d="M150 28 V270 M144 28 H156 M144 270 H156"/><path d="M270 75 L291 250 M264 76 L276 74 M286 252 L297 248"/></g>
      <g fill="#A66B2E" fontSize="12" fontWeight="600"><text x="150" y="12" textAnchor="middle">Shoulder</text><text x="150" y="137" textAnchor="middle">Bust</text><text x="158" y="250">Length</text><text x="281" y="160" transform="rotate(82 281 160)" textAnchor="middle">Sleeve</text></g>
    </svg>
  );
}

export default function SizeGuide({ kind }: { kind: GuideKind }) {
  const [open, setOpen] = useState(false);
  const guide = guides[kind];
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="mt-3 inline-flex min-h-11 touch-manipulation items-center text-xs tracking-[0.12em] underline underline-offset-4 hover:text-[#9B7445]" aria-haspopup="dialog">
        VIEW SIZE GUIDE
      </button>
      {open && <div className="fixed inset-0 z-[100] flex items-start justify-center overflow-y-auto overscroll-contain bg-black/65 p-2 sm:items-center sm:p-6" onMouseDown={event => { if (event.target === event.currentTarget) setOpen(false); }}>
        <section role="dialog" aria-modal="true" aria-labelledby="size-guide-title" className="relative my-2 max-h-[calc(100dvh-1rem)] w-full max-w-5xl overflow-y-auto overscroll-contain bg-[#F3EFE7] p-4 pb-6 text-[#22221F] shadow-2xl sm:my-0 sm:max-h-[92vh] sm:p-8">
          <button type="button" onClick={() => setOpen(false)} aria-label="Close size guide" className="absolute right-3 top-2 z-10 flex min-h-11 min-w-11 touch-manipulation items-center justify-center text-2xl leading-none">×</button>
          <p className="text-center text-[9px] tracking-[0.3em] text-[#9B7445]">MAISON ÉVRAND · SIZE GUIDE</p>
          <h2 id="size-guide-title" className="mt-2 text-center font-serif text-2xl sm:text-3xl">{guide.title}</h2>
          <div className="mt-5 grid min-w-0 items-center gap-4 md:grid-cols-[0.8fr_1.2fr]">
            <div className="border-y border-[#C4AD89] py-3"><MeasurementIllustration kind={kind}/><p className="text-center text-[9px] tracking-[0.12em] text-[#6D665B]">GARMENT MEASUREMENT DIAGRAM</p></div>
            <div className="min-w-0 overflow-x-auto overscroll-x-contain rounded-sm border border-[#C4AD89]/50" role="region" aria-label="Scrollable size measurement table" tabIndex={0}>
              <table className="w-full min-w-[620px] border-collapse text-center text-[11px] sm:text-xs">
                <thead><tr className="bg-[#22221F] text-[#F3EFE7]"><th className="p-2 text-left">Measurement</th>{guide.sizes.map(size => <th key={size} className="p-2">{size}</th>)}</tr></thead>
                <tbody>{guide.rows.map(row => <tr key={row[0]} className="border-b border-[#C4AD89]/70"><th className="whitespace-nowrap p-2 text-left font-medium">{row[0]}</th>{row.slice(1).map((value, index) => <td key={index} className="p-2 tabular-nums">{value}</td>)}</tr>)}</tbody>
              </table>
              <p className="sticky left-0 mt-2 text-[10px] text-[#6D665B] md:hidden">Swipe sideways to view all sizes →</p>
            </div>
          </div>
          <p className="mt-5 text-center text-xs leading-6 text-[#625C52]">{guide.note}</p>
          <p className="mt-2 text-center text-[10px] tracking-[0.1em] text-[#8B744F]">If you are between sizes, contact our team before ordering.</p>
        </section>
      </div>}
    </>
  );
}
