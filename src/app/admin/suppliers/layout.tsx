import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Supplier Centre — Muse HQ",
  robots: {
    index: false,
    follow: false,
  },
};

export default function SupplierCentreLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
