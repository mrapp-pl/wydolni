// Wspólne ładunki XSS dla testów renderowania treści (Markdown bloga, Dokumenty, JSON-LD, asystent).
// Plik nie jest importowany przez kod aplikacji — tylko przez testy.

/** Adresy, które nie mogą trafić do `href` (schematy skryptowe, zaciemnione znakami sterującymi i kodowaniem). */
export const DANGEROUS_HREFS = [
  "javascript:alert(1)",
  "JaVaScRiPt:alert(1)",
  "  javascript:alert(1)",
  "\tjavascript:alert(1)",
  "java%0ascript:alert(1)",
  "&#106;avascript:alert(1)",
  "data:text/html,<script>alert(1)</script>",
  "vbscript:msgbox(1)",
  "//evil.example/x",
] as const;

/** Znaczniki i atrybuty, które nie mogą pojawić się w wyniku jako żywy HTML. */
export const HTML_PAYLOADS = [
  "<script>alert(1)</script>",
  "<img src=x onerror=alert(1)>",
  "<svg onload=alert(1)>",
  '<a href="javascript:alert(1)" onclick="alert(1)">x</a>',
  '<div onmouseover="alert(1)">x</div>',
  "<iframe src=javascript:alert(1)></iframe>",
  "</script><script>alert(1)</script>",
] as const;

/** Żywy (nieescapowany) znacznik albo atrybut zdarzenia w HTML-u. */
export const LIVE_MARKUP = /<(script|img|svg|iframe|object|embed|style|link|meta|form|input|details|video|audio|body)\b/i;
/** Atrybut `on*=` wewnątrz otwartego znacznika (poza tekstem już zamienionym na `&lt;`). */
export const LIVE_EVENT_ATTR = /<[^>]*\son[a-z]+\s*=/i;
