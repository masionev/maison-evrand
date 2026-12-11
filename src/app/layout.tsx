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
  title: {
    default: "Maison Évrand | The Art of Dressing with Confidence",
    template: "%s | Maison Évrand",
  },
  description:
    "Discover Maison Évrand: considered menswear inspired by traditional tailoring and modern everyday elegance.",
  applicationName: "Maison Évrand",
  keywords: [
    "Maison Évrand",
    "menswear",
    "tailored suits",
    "mens blazers",
    "dress shirts",
    "tailored trousers",
    "everyday elegance",
  ],
  openGraph: {
    title: "Maison Évrand | The Art of Dressing with Confidence",
    description:
      "A considered expression of modern menswear, shaped by the traditions of tailoring.",
    siteName: "Maison Évrand",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Maison Évrand",
    description:
      "The art of dressing with confidence. Considered menswear and everyday elegance.",
  },
  robots: {
    index: true,
    follow: true,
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
