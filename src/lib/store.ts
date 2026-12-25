export type ProductColour = "Black" | "Midnight Navy" | "Charcoal";

export type Product = {
  id: string;
  slug: string;
  name: string;
  category: string;
  image: string;
  colourImages: Record<ProductColour, string>;
  price: number; // Approved displayed retail price in USD; keep supplier costs separate.
  currency: "USD";
  description: string;
  sizes: string[];
};

export const PRODUCT_COLOURS: ProductColour[] = ["Black", "Midnight Navy", "Charcoal"];

// Single source of truth for all storefront price displays, bag totals and checkout enquiry totals.
// These are the founder-approved retail prices, not automatically inferred supplier costs.
export const products: Product[] = [
  {
    id: "blazer-001", slug: "the-european-blazer",
    name: "European Blazer", category: "THE BLAZER EDIT",
    image: "/images/blazer-black.webp", colourImages: { "Black": "/images/blazer-black.webp", "Midnight Navy": "/images/Moody%20Navy%20Suit%20Portrait.png", "Charcoal": "/images/blazer-charcoal.webp" }, price: 119.99, currency: "USD",
    description: "A versatile layer for a more considered wardrobe. Request exact fabric, fit guidance and current availability.",
    sizes: ["XS", "S", "M", "L", "XL", "2XL", "3XL", "4XL", "5XL"]
  },
  {
    id: "trouser-001", slug: "refined-tailored-trouser",
    name: "Signature Tailored Trousers", category: "TAILORED SEPARATES",
    image: "/images/trousers-black.webp", colourImages: { "Black": "/images/trousers-black.webp", "Midnight Navy": "/images/trousers-midnight-navy.webp", "Charcoal": "/images/trousers-charcoal.webp" }, price: 84.99, currency: "USD",
    description: "A clean foundation for modern dressing. Request the full measurement chart, fabric details and availability.",
    sizes: ["2XS", "XS", "S", "M", "L", "XL", "2XL", "3XL", "4XL"]
  },
  {
    id: "suit-001", slug: "signature-tailored-suit",
    name: "Signature Tailored Suit", category: "FORMAL TAILORING",
    image: "/images/suit-black.webp", colourImages: { "Black": "/images/suit-black.webp", "Midnight Navy": "/images/Navy%20Suit%20in%20the%20Stone%20Courtyard.png", "Charcoal": "/images/suit-charcoal.webp" }, price: 179.99, currency: "USD",
    description: "A considered silhouette for formal occasions. Request verified fabric details, measurements and current availability.",
    sizes: ["S", "M", "L", "XL", "2XL", "3XL", "4XL"]
  }
];

export type CartLine = { productId: string; size: string; colour: string; quantity: number };

export const money = (price: number) =>
  price > 0
    ? `${new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(price)} USD`
    : "Price on enquiry";
