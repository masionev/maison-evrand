import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Export static HTML/CSS/JS for Cloudflare Pages. Client-side React and
  // Framer Motion interactions remain in the browser bundle.
  output: "export",
  cacheComponents: false,
  partialPrefetching: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
