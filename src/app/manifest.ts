import type { MetadataRoute } from "next";
/** Lets people install the web app. It still needs a connection: nothing is stored for offline use. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/dashboard", name: "GrowAI", short_name: "GrowAI", description: "Plan, write, schedule and measure your social content, and look after the people it brings in.",
    start_url: "/dashboard", scope: "/", display: "standalone", background_color: "#0c0c0f", theme_color: "#0c0c0f",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }, { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
