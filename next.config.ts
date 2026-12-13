import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Generate static HTML, CSS and JavaScript in /out for Cloudflare Pages.
  // Framer Motion and the existing React interactions remain in the client bundles.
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
