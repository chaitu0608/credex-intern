import type { MetadataRoute } from "next";
import { getAppUrl } from "@/lib/app-url";

export default function sitemap(): MetadataRoute.Sitemap {
  return ["", "/play", "/jobs", "/new", "/agents", "/bill"].map((path) => ({ url: `${getAppUrl()}${path}` }));
}
