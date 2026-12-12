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

const siteDescription =
  "Maison Évrand is an independent menswear house exploring timeless tailoring and modern dressing. Discover the developing collection and enquire directly with the house.";

export const metadata: Metadata = {
  title: {
    default: "Maison Évrand | The Art of Dressing Well",
    template: "%s | Maison Évrand",
  },
  description: siteDescription,
  applicationName: "Maison Évrand",
  openGraph: {
    type: "website",
    siteName: "Maison Évrand",
    title: "Maison Évrand | The Art of Dressing Well",
    description: siteDescription,
    images: [
      {
        url: "/images/MyVHnICXPHgtEWdUiKtp6EE7og.png",
        alt: "Maison Évrand menswear campaign",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Maison Évrand | The Art of Dressing Well",
    description: siteDescription,
    images: ["/images/MyVHnICXPHgtEWdUiKtp6EE7og.png"],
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
