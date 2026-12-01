// Proste, deterministyczne narzędzia do Markdownu wpisów (bez parsera AST — wpisy mają stały wzorzec § 8.3).

export type MdLink = { text: string; url: string; line: string };
export type MdImage = { alt: string; url: string };
export type Section = {
  /** Śródtytuł `## …`; pusty dla wstępu przed pierwszym śródtytułem. */
  heading: string;
  lines: string[];
};

const LINK = /(?<!!)\[([^\]]*)\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"]*")?\s*\)/g;
const IMAGE = /!\[([^\]]*)\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"]*")?\s*\)/g;
const AUTOLINK = /<(https?:\/\/[^>\s]+)>/g;

/** Wszystkie linki Markdown (`[tekst](url)` i `<https://…>`) z linią, w której stoją. */
export function extractLinks(markdown: string): MdLink[] {
  const links: MdLink[] = [];
  for (const line of markdown.split(/\r?\n/)) {
    for (const m of line.matchAll(LINK)) links.push({ text: m[1] ?? "", url: m[2] ?? "", line });
    for (const m of line.matchAll(AUTOLINK)) links.push({ text: "", url: m[1] ?? "", line });
  }
  return links;
}

export function extractImages(markdown: string): MdImage[] {
  return [...markdown.matchAll(IMAGE)].map((m) => ({ alt: m[1] ?? "", url: m[2] ?? "" }));
}

/** Dzieli treść na sekcje po śródtytułach `##` (nagłówki `###` zostają w sekcji). */
export function splitSections(markdown: string): Section[] {
  const sections: Section[] = [{ heading: "", lines: [] }];
  let inFence = false;
  for (const line of markdown.split(/\r?\n/)) {
    if (/^\s*```/.test(line)) inFence = !inFence;
    const heading = !inFence ? /^##\s+(.+?)\s*#*\s*$/.exec(line) : null;
    if (heading) sections.push({ heading: heading[1] ?? "", lines: [] });
    else sections[sections.length - 1]!.lines.push(line);
  }
  return sections.filter((s, i) => i > 0 || s.lines.some((l) => l.trim() !== ""));
}

/** Pozycje listy (`- …`, `* …`, `1. …`) — każda to osobny „punkt” przeglądu. */
export function listItems(lines: string[]): string[] {
  const items: string[] = [];
  for (const line of lines) {
    if (/^\s*(?:[-*+]|\d+\.)\s+/.test(line)) items.push(line.replace(/^\s*(?:[-*+]|\d+\.)\s+/, ""));
    else if (items.length > 0 && /^\s{2,}\S/.test(line)) items[items.length - 1] += ` ${line.trim()}`;
  }
  return items;
}

/** Sekcja jest listą, gdy jej niepusta treść to wyłącznie punkty listy (np. „Warto przeczytać”). */
export function isListSection(lines: string[]): boolean {
  const content = lines.filter((l) => l.trim() !== "" && !/^\s*(?:---|\*\*\*)\s*$/.test(l));
  return content.length > 0 && content.every((l) => /^\s*(?:[-*+]|\d+\.)\s+/.test(l) || /^\s{2,}\S/.test(l));
}

/** Tekst bez składni Markdown; `keepLinkText: false` usuwa teksty linków (tytuły źródeł) razem z adresami. */
export function toPlainText(markdown: string, { keepLinkText = true } = {}): string {
  return markdown
    .replace(/```[\s\S]*?```/g, " ")
    .replace(IMAGE, " ")
    .replace(LINK, (_, text: string) => (keepLinkText ? text : " "))
    .replace(AUTOLINK, " ")
    .replace(/https?:\/\/\S+/g, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/^\s{0,3}(?:#{1,6}|>|[-*+]|\d+\.)\s+/gm, "")
    .replace(/[*_`~]+/g, "")
    .replace(/[ \t]+/g, " ");
}

/** Liczba słów (litery/cyfry; znaki interpunkcyjne się nie liczą). */
export function countWords(text: string): number {
  return (text.match(/[\p{L}\p{N}]+(?:[-'’][\p{L}\p{N}]+)*/gu) ?? []).length;
}

/** Adres porównywalny między wpisem a listą źródeł: bez `#`, `www.`, końcowego `/` i parametrów śledzących. */
export function normalizeUrl(raw: string): string {
  try {
    const url = new URL(raw);
    url.hash = "";
    for (const key of [...url.searchParams.keys()]) {
      if (/^(utm_|fbclid|gclid)/i.test(key)) url.searchParams.delete(key);
    }
    const host = url.hostname.toLowerCase().replace(/^www\./, "");
    const path = url.pathname.replace(/\/+$/, "");
    return `${host}${path}${url.search}`;
  } catch {
    return raw.trim();
  }
}

export function hostOf(raw: string): string | null {
  try {
    return new URL(raw).hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return null;
  }
}
