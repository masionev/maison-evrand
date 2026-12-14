export type ProductColour = "Black" | "Midnight Navy" | "Charcoal";

export type Product = {
  id: string;
  slug: string;
  name: string;
  category: string;
  image: string;
  colourImages: Record<ProductColour, string>;
  price: number; // Approved displayed retail price in USD.
  currency: "USD";
  description: string;
  sizes: string[];
};

export const PRODUCT_COLOURS: ProductColour[] = ["Black", "Midnight Navy", "Charcoal"];

export const products: Product[] = [
  {
    id: "suit-001", slug: "signature-tailored-suit",
    name: "The Signature Suit", category: "FORMAL TAILORING",
    image: "/images/My4FqFzCyLn0zFKaieMNVkNHbvM.png", colourImages: { "Black": "/images/product-colours/suit-black.webp", "Midnight Navy": "/images/product-colours/suit-midnight-navy.webp", "Charcoal": "/images/product-colours/suit-charcoal.webp" }, price: 149.99, currency: "USD",
    description: "A considered silhouette for formal occasions. Request verified fabric details, measurements and current availability.",
    sizes: ["XS", "S", "M", "L", "XL", "XXL"]
  },
  {
    id: "blazer-001", slug: "the-european-blazer",
    name: "The Évrand Blazer", category: "THE BLAZER EDIT",
    image: "/images/wyaJG2pxuddmsOd1wrPHRxXps1c.png", colourImages: { "Black": "/images/product-colours/blazer-black.webp", "Midnight Navy": "/images/product-colours/blazer-midnight-navy.webp", "Charcoal": "/images/product-colours/blazer-charcoal.webp" }, price: 99.99, currency: "USD",
    description: "A versatile layer for a more considered wardrobe. Request exact fabric, fit guidance and current availability.",
    sizes: ["XS", "S", "M", "L", "XL", "XXL"]
  },
  {
    id: "trouser-001", slug: "refined-tailored-trouser",
    name: "The Straight Trouser", category: "TAILORED SEPARATES",
    image: "/images/s8JEs1JQikF7Opo8tls4WieSL9k.png", colourImages: { "Black": "/images/product-colours/trousers-black.webp", "Midnight Navy": "/images/product-colours/trousers-midnight-navy.webp", "Charcoal": "/images/product-colours/trousers-charcoal.webp" }, price: 69.99, currency: "USD",
    description: "A clean foundation for modern dressing. Request the full measurement chart, fabric details and availability.",
    sizes: ["XS", "S", "M", "L", "XL", "XXL"]
  }
];

export type CartLine = { productId: string; size: string; colour: string; quantity: number };

export const money = (price: number) =>
  price > 0
    ? `${new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(price)} USD`
    : "Price on enquiry";
