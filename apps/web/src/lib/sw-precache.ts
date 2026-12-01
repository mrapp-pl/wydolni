/** Własne pliki /_next/static, które strona załadowała (adresy z Resource Timing) — do zapisu przez service workera przy pierwszej wizycie. */
export function staticAssetUrls(resourceNames: readonly string[], origin: string, limit = 60): string[] {
  const urls: string[] = [];
  for (const name of resourceNames) {
    try {
      const u = new URL(name);
      if (u.origin === origin && u.pathname.startsWith("/_next/static/") && !urls.includes(u.href)) urls.push(u.href);
    } catch {
      // nie adres — pomijamy
    }
    if (urls.length >= limit) break;
  }
  return urls;
}
