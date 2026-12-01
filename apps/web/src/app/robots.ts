import type { MetadataRoute } from "next";
import { absoluteUrl } from "@/components/calc/seo";

// Panel /app NIE jest blokowany w robots.txt celowo: robot musi móc wejść na stronę, żeby zobaczyć
// `noindex` (app/app/layout.tsx). Zablokowany adres z linkami z zewnątrz potrafi trafić do wyników bez treści.
export default function robots(): MetadataRoute.Robots {
  return {
    // /api i /auth to endpointy bez treści dla ludzi — nie marnują budżetu crawlowania.
    rules: { userAgent: "*", allow: "/", disallow: ["/api/", "/auth/"] },
    sitemap: absoluteUrl("/sitemap.xml"),
  };
}
