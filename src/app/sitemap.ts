import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/site-url";
export const dynamic = "force-dynamic";
export default function sitemap(): MetadataRoute.Sitemap {
  return ["", "/pricing", "/register", "/login", "/terms", "/privacy", "/cookies", "/delete-account"].map((path) => ({ url: siteUrl() + path, changeFrequency: "monthly", priority: path === "" ? 1 : 0.5 }));
}
