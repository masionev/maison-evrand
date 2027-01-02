import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { products } from "@/lib/store";
import ProductDetails from "./ProductDetails";

export function generateStaticParams() {
  return products.map((product) => ({ slug: product.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const product = products.find((item) => item.slug === slug);
  if (!product) return { title: "Piece not found" };
  return {
    title: product.name,
    description: `${product.name}. ${product.description}`,
    openGraph: {
      title: `${product.name} | Maison Évrand`,
      description: product.description,
      images: [{ url: product.image, alt: product.name }],
    },
  };
}

export default async function ProductPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const product = products.find((item) => item.slug === slug);
  if (!product) notFound();
  return <ProductDetails product={product} />;
}
