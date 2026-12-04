// Blog (faza 1): wpisy z plików content/blog/*.md, czytane synchronicznie przy budowie (SSG).
// Tylko serwer. Markdown → HTML przez `marked` bez surowego HTML i bez obrazów (zero cudzych zdjęć).

import { Marked, type Tokens } from "marked";
import type { Post } from "@wydolni/agents/content";
import { listPublished, readPublished } from "@wydolni/agents/repo";
import { siteBaseUrl } from "@/components/calc/seo";

/** Adres witryny — to samo źródło co `absoluteUrl()` (calc/seo), żeby canonical bloga zgadzał się z sitemap. */
export const siteUrl = siteBaseUrl;

export const getPublishedPosts = (): Post[] => listPublished();
export const getPublishedPost = (slug: string): Post | null => readPublished(slug);

const escapeHtml = (text: string) =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Dozwolone adresy linków: http(s), mailto, ścieżki względne i kotwice. */
const safeHref = (href: string) => /^(https?:\/\/|mailto:|\/(?!\/)|#)/i.test(href.trim());

const marked = new Marked({
  gfm: true,
  renderer: {
    html(token: Tokens.HTML | Tokens.Tag) {
      return escapeHtml(token.text);
    },
    image() {
      return "";
    },
    link({ href, tokens }: Tokens.Link) {
      const text = this.parser.parseInline(tokens);
      if (!safeHref(href)) return text;
      const external = /^https?:\/\//i.test(href);
      return `<a href="${escapeHtml(href)}"${external ? ' rel="noopener noreferrer"' : ""}>${text}</a>`;
    },
    paragraph({ tokens, text }: Tokens.Paragraph) {
      const inner = this.parser.parseInline(tokens);
      // Linia „**Źródła:** …” pod newsem — mniejsza i spokojniejsza niż treść.
      const sourcesLine = /^\*\*Źródła:?\*\*/.test(text.trim());
      return sourcesLine ? `<p class="text-sm text-muted">${inner}</p>\n` : `<p>${inner}</p>\n`;
    },
  },
});

/** Treść wpisu jako HTML. Pomija ewentualny nagłówek H1 (tytuł jest we frontmatter). */
export function renderMarkdown(body: string): string {
  return marked.parse(body.replace(/^\s*#\s+[^\n]*\n/, ""), { async: false });
}

/** Calendar day `YYYY-MM-DD` → RFC 822 for RSS, at 12:00 UTC so the day is the same in UTC and Warsaw, winter and summer. */
export function rssDate(isoDate: string): string {
  return new Date(`${isoDate}T12:00:00Z`).toUTCString();
}
