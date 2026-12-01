/** Odznaka „Zrobione z Wydolni” — statyczne SVG (public/) i gotowy kod linku dla blogów i klubów. */
export const BADGE_FILES = { light: "/odznaka-wydolni.svg", dark: "/odznaka-wydolni-ciemna.svg" } as const;
export type BadgeVariant = keyof typeof BADGE_FILES;

export const BADGE_SIZE = { width: 220, height: 56 } as const;

const escapeAttr = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/**
 * Fragment HTML: link do strony głównej z obrazkiem odznaki. Bez skryptu i bez ramek; obraz z naszej domeny
 * (nic się nie ładuje od osób trzecich). `site` bez końcowego ukośnika.
 */
export function badgeSnippet(site: string, variant: BadgeVariant, alt: string): string {
  const base = site.replace(/\/+$/, "");
  const { width, height } = BADGE_SIZE;
  return `<a href="${escapeAttr(base)}/"><img src="${escapeAttr(base)}${BADGE_FILES[variant]}" width="${width}" height="${height}" alt="${escapeAttr(alt)}"></a>`;
}
