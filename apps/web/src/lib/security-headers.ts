// Nagłówki obronne dla każdej odpowiedzi. Osobny moduł, żeby test pilnował ich zawartości (next.config.ts tylko je woła).
// Pełny `script-src` (CSP z nonce) wymaga osobnego przeglądu skryptów Next — tu tylko dyrektywy, które niczego nie łamią:
// bez ramek (clickjacking na formularzach konta i zgód), bez wtyczek (`object-src`), bez podmiany `<base>`.

export type HeaderEntry = { key: string; value: string };

export const CONTENT_SECURITY_POLICY = "frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self'";

// HSTS: rok, bez includeSubDomains/preload (to osobna decyzja — dotyka też subdomen niezwiązanych z aplikacją).
export const STRICT_TRANSPORT_SECURITY = "max-age=31536000";

// Web nie używa czujników ani łączności sprzętowej — zamykamy je, żeby ewentualny wstrzyknięty skrypt ich nie dostał.
export const PERMISSIONS_POLICY =
  "camera=(), microphone=(), geolocation=(), payment=(), usb=(), accelerometer=(), gyroscope=(), magnetometer=(), bluetooth=(), serial=(), hid=(), interest-cohort=()";

export function securityHeaders(options: { indexing: boolean }): HeaderEntry[] {
  return [
    { key: "X-Frame-Options", value: "DENY" },
    { key: "Content-Security-Policy", value: CONTENT_SECURITY_POLICY },
    { key: "Strict-Transport-Security", value: STRICT_TRANSPORT_SECURITY },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    // Okno strony nie dzieli kontekstu z oknami obcych domen (brak window.opener z cudzej strony).
    { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
    { key: "Permissions-Policy", value: PERMISSIONS_POLICY },
    // Pliki Flash/PDF z naszej domeny nie mogą wczytywać polityk międzydomenowych (koszt zerowy).
    { key: "X-Permitted-Cross-Domain-Policies", value: "none" },
    // Fail-closed: podglądy (np. wydolni-git-….vercel.app) nie trafiają do wyszukiwarek, dopóki SITE_INDEXING ≠ "true".
    ...(options.indexing ? [] : [{ key: "X-Robots-Tag", value: "noindex, nofollow" }]),
  ];
}
