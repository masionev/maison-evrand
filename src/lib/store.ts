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
    name: "The Signature Suit", category: "TAILORED SUITS",
    image: "/images/My4FqFzCyLn0zFKaieMNVkNHbvM.png", price: 0, currency: "USD",
    description: "A considered approach to formal dressing. Explore the silhouette and request current details, sizing guidance and availability before placing an order.",
    sizes: ["XS", "S", "M", "L", "XL", "XXL"]
  },
  {
    id: "blazer-001", slug: "the-european-blazer",
    name: "The Évrand Blazer", category: "BLAZERS",
    image: "/images/wyaJG2pxuddmsOd1wrPHRxXps1c.png", price: 0, currency: "USD",
    description: "A versatile tailored layer, presented with a focus on clean lines and understated style. Request current product details and availability from the house.",
    sizes: ["XS", "S", "M", "L", "XL", "XXL"]
  },
  {
    id: "trouser-001", slug: "refined-tailored-trouser",
    name: "The Refined Tailored Trouser", category: "TROUSERS",
    image: "/images/s8JEs1JQikF7Opo8tls4WieSL9k.png", price: 0, currency: "USD",
    description: "A considered foundation for a tailored wardrobe. Request current details, fit guidance and availability before placing an order.",
    sizes: ["XS", "S", "M", "L", "XL", "XXL"]
  },
  {
    id: "shirt-001", slug: "essential-dress-shirt",
    name: "The Essential Dress Shirt", category: "DRESS SHIRTS",
    image: "/images/Q68DoS2Q0oEVF0OovMs0aJHhXg.png", price: 0, currency: "USD",
    description: "A considered everyday essential with a timeless point of view. Request current product details, sizing guidance and availability.",
    sizes: ["XS", "S", "M", "L", "XL", "XXL"]
  }
];

export type CartLine = { productId: string; size: string; quantity: number };

export const money = (price: number) =>
  price > 0
    ? new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(price)
    : "Price on enquiry";
