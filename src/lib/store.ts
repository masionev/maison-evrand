export type Product = {
  id: string;
  slug: string;
  name: string;
  category: string;
  image: string;
  price: number; // Keep at 0 until supplier cost, fulfilment and retail price are verified.
  currency: "USD";
  description: string;
  sizes: string[];
};

export const products: Product[] = [
  {
    id: "suit-001", slug: "signature-tailored-suit",
    name: "The Signature Suit", category: "FORMAL TAILORING",
    image: "/images/My4FqFzCyLn0zFKaieMNVkNHbvM.png", price: 0, currency: "USD",
    description: "A considered silhouette for formal occasions. Request verified fabric details, measurements and current availability.",
    sizes: ["XS", "S", "M", "L", "XL", "XXL"]
  },
  {
    id: "blazer-001", slug: "the-european-blazer",
    name: "The Évrand Blazer", category: "THE BLAZER EDIT",
    image: "/images/wyaJG2pxuddmsOd1wrPHRxXps1c.png", price: 0, currency: "USD",
    description: "A versatile layer for a more considered wardrobe. Request exact fabric, fit guidance and current availability.",
    sizes: ["XS", "S", "M", "L", "XL", "XXL"]
  },
  {
    id: "trouser-001", slug: "refined-tailored-trouser",
    name: "The Straight Trouser", category: "TAILORED SEPARATES",
    image: "/images/s8JEs1JQikF7Opo8tls4WieSL9k.png", price: 0, currency: "USD",
    description: "A clean foundation for modern dressing. Request the full measurement chart, fabric details and availability.",
    sizes: ["XS", "S", "M", "L", "XL", "XXL"]
  },
  {
    id: "shirt-001", slug: "essential-dress-shirt",
    name: "The Essential Shirt", category: "WARDROBE ESSENTIALS",
    image: "/images/Q68DoS2Q0oEVF0OovMs0aJHhXg.png", price: 0, currency: "USD",
    description: "An understated everyday essential. Request exact product details, sizing guidance and availability.",
    sizes: ["XS", "S", "M", "L", "XL", "XXL"]
  }
];

export type CartLine = { productId: string; size: string; colour: string; quantity: number };

export const money = (price: number) =>
  price > 0
    ? new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(price)
    : "Price on enquiry";
