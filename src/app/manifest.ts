import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Mpempe",
    short_name: "Mpempe",
    description: "A shared baby wishlist that reads product pages and checks them against your needs.",
    start_url: "/",
    display: "standalone",
    background_color: "#fbf6f2",
    theme_color: "#b4532f",
    icons: [
      { src: "/pwa-icon/192", sizes: "192x192", type: "image/png" },
      { src: "/pwa-icon/512", sizes: "512x512", type: "image/png" },
      { src: "/pwa-icon/512", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
