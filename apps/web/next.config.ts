import type { NextConfig } from "next";
import { securityHeaders } from "./src/lib/security-headers";
import { embedHeaders } from "./src/lib/embed";
import { SITE_DEFAULT_URL, SITE_REDIRECT_HOSTS } from "@wydolni/core/site";

const indexing = process.env.SITE_INDEXING === "true";

const nextConfig: NextConfig = {
  transpilePackages: ["@wydolni/core", "@wydolni/ui-tokens", "@wydolni/data", "@wydolni/db", "@wydolni/agents", "@wydolni/assistant"],
  poweredByHeader: false,
  // Nagłówki obronne dla każdej odpowiedzi: bez osadzania w ramkach (clickjacking na formularzach konta i zgód),
  // bez zgadywania typu MIME, adres strony bez ścieżki dla obcych domen, bez kamery/mikrofonu/lokalizacji w web.
  async headers() {
    return [
      // Cały serwis poza /embed/*: bez ramek. Wyjątek jest w osobnej regule niżej, więc `frame-ancestors *` nie wycieka.
      { source: "/((?!embed(?:/|$)).*)", headers: securityHeaders({ indexing }) },
      // Widżety do osadzenia na cudzych stronach (bez śledzenia i zapisów).
      { source: "/embed/:path*", headers: embedHeaders({ indexing }) },
      // Service worker: zawsze świeża wersja (bez pamięci podręcznej) i tylko skrypty z naszej domeny.
      {
        source: "/sw.js",
        headers: [
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Content-Security-Policy", value: "default-src 'self'; script-src 'self'" },
        ],
      },
    ];
  },
  // Produkcyjne hosty przekierowują 308 na adres kanoniczny; podglądy PR (wydolni-git-….vercel.app) zostają bez zmian.
  async redirects() {
    return SITE_REDIRECT_HOSTS.map((host) => ({
      source: "/:path*",
      has: [{ type: "host" as const, value: host }],
      destination: `${SITE_DEFAULT_URL}/:path*`,
      permanent: true,
    }));
  },
  cacheComponents: true,
  partialPrefetching: true,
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
