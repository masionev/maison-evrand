import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

const siteDescription =
  "Refined menswear. Timeless presence. Explore the Maison Évrand collection of considered tailoring and modern essentials.";

export const metadata: Metadata = {
  title: {
    default: "Maison Évrand — Elegance, Defined.",
    template: "%s | Maison Évrand",
  },
  description: siteDescription,
  applicationName: "Maison Évrand",
  openGraph: {
    type: "website",
    siteName: "Maison Évrand",
    title: "Maison Évrand — Elegance, Defined.",
    description: siteDescription,
    images: [{ url: "/images/MyVHnICXPHgtEWdUiKtp6EE7og.png", alt: "Maison Évrand menswear campaign" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Maison Évrand — Elegance, Defined.",
    description: siteDescription,
    images: ["/images/MyVHnICXPHgtEWdUiKtp6EE7og.png"],
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
