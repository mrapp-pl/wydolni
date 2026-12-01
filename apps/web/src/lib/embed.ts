// Widżety do osadzenia (/embed/*): jedyne strony, które wolno wstawić w ramkę na cudzej stronie.
// Reszta serwisu zostaje z blokadą ramek (clickjacking na logowaniu i zgodach) — patrz `securityHeaders`.
import { securityHeaders, type HeaderEntry } from "./security-headers";

export const EMBED_PREFIX = "/embed";

/** Czy ścieżka to widżet do osadzenia (dokładnie `/embed` lub `/embed/...`). */
export function isEmbedPath(path: string): boolean {
  return path === EMBED_PREFIX || path.startsWith(`${EMBED_PREFIX}/`);
}

/** Nagłówki dla `/embed/*`: te same co dla serwisu, ale z zezwoleniem na ramki (bez X-Frame-Options, `frame-ancestors *`). */
export function embedHeaders(options: { indexing: boolean }): HeaderEntry[] {
  return securityHeaders(options)
    .filter((h) => h.key !== "X-Frame-Options")
    .map((h) =>
      h.key === "Content-Security-Policy" ? { ...h, value: h.value.replace("frame-ancestors 'none'", "frame-ancestors *") } : h,
    );
}
