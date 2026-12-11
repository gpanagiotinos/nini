import type { NextConfig } from "next";

/**
 * Security headers for every response. frame-ancestors stops other sites
 * from embedding the app in a frame. A full script policy is left out: the
 * pages are prerendered and served from a cache, so they cannot carry the
 * per-request nonce that Next.js needs for its inline scripts.
 */
const SECURITY_HEADERS = [
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self'" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Strict-Transport-Security", value: "max-age=31536000" },
];

const nextConfig: NextConfig = {
  async headers() {
    return [{ source: "/:path*", headers: SECURITY_HEADERS }];
  },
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
