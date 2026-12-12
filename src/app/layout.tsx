import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Maison Évrand | Considered Menswear",
  description: "Discover Maison Évrand: considered menswear shaped by the traditions of tailoring, with a focus on fit, quality and accessible luxury.",
  metadataBase: new URL("https://maison-evrand.vercel.app"),
  openGraph: {
    title: "Maison Évrand | Considered Menswear",
    description: "The art of dressing well. Discover considered menswear from Maison Évrand.",
    siteName: "Maison Évrand",
    type: "website",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
