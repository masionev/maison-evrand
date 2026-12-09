export type Product = {
  id: string;
  slug: string;
  name: string;
  category: string;
  image: string;
  price: number; // Set your selling price here. 0 displays "Price to be announced".
  currency: "USD";
  description: string;
  sizes: string[];
};

export const products: Product[] = [
  {
    id: "suit-001", slug: "signature-tailored-suit",
    name: "The Signature Tailored Suit", category: "TAILORED SUITS",
    image: "/images/My4FqFzCyLn0zFKaieMNVkNHbvM.png", price: 0, currency: "USD",
    description: "A considered expression of formal dressing, designed around timeless tailoring and a refined silhouette.",
    sizes: ["XS", "S", "M", "L", "XL", "XXL"]
  },
  {
    id: "blazer-001", slug: "the-european-blazer",
    name: "The European Blazer", category: "BLAZERS",
    image: "/images/wyaJG2pxuddmsOd1wrPHRxXps1c.png", price: 0, currency: "USD",
    description: "A versatile tailored layer for occasions that call for understated elegance.",
    sizes: ["XS", "S", "M", "L", "XL", "XXL"]
  },
  {
    id: "trouser-001", slug: "refined-tailored-trouser",
    name: "The Refined Tailored Trouser", category: "TROUSERS",
    image: "/images/s8JEs1JQikF7Opo8tls4WieSL9k.png", price: 0, currency: "USD",
    description: "Clean lines and considered proportions, made to complement a modern tailored wardrobe.",
    sizes: ["XS", "S", "M", "L", "XL", "XXL"]
  },
  {
    id: "shirt-001", slug: "essential-dress-shirt",
    name: "The Essential Dress Shirt", category: "DRESS SHIRTS",
    image: "/images/Q68DoS2Q0oEVF0OovMs0aJHhXg.png", price: 0, currency: "USD",
    description: "An everyday essential with a timeless point of view and a quietly polished finish.",
    sizes: ["XS", "S", "M", "L", "XL", "XXL"]
  }
];

export type CartLine = { productId: string; size: string; quantity: number };

export const money = (price: number) =>
  price > 0
    ? new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(price)
    : "Price to be announced";
