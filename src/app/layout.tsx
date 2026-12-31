import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { CurrencyProvider } from "@/components/CurrencyProvider";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

const siteTitle = "Maison Évrand — Dress with Intention.";
const siteDescription =
  "Modern tailoring. Timeless presence. Discover a considered edit of refined menswear by Maison Évrand.";

export const metadata: Metadata = {
  title: {
    default: siteTitle,
    template: "%s | Maison Évrand",
  },
  description: siteDescription,
  applicationName: "Maison Évrand",
  openGraph: {
    type: "website",
    siteName: "Maison Évrand",
    title: siteTitle,
    description: siteDescription,
    images: [{ url: "/images/Modern%20Black%20Blazer%20in%20Stone%20Courtyard.png", alt: "Maison Évrand editorial menswear campaign" }],
  },
  twitter: {
    card: "summary_large_image",
    title: siteTitle,
    description: siteDescription,
    images: ["/images/Modern%20Black%20Blazer%20in%20Stone%20Courtyard.png"],
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col"><CurrencyProvider>{children}</CurrencyProvider></body>
    </html>
  );
}
