import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Cache Components (Partial Prerendering) stays off. In production the app runs
  // on AWS through OpenNext 3.9, which serves the prerendered shell of a page but
  // does not resume it, so signed-in pages would stay on their loading skeleton.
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
