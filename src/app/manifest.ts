import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "GoShop",
    short_name: "GoShop",
    description: "Find the cheapest store for your grocery list.",
    start_url: "/",
    display: "standalone",
    background_color: "#e9eeeb",
    theme_color: "#e9eeeb",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }],
  };
}
