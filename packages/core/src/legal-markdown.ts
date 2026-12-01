// Publiczna część Dokumentu z pliku `docs/legal/*.md`: bez tytułu H1 (jest w nagłówku strony), bez wstępnej
// notki „SZKIC DO PRZEGLĄDU…” (zastępuje ją baner), bez linii „Wersja:” (wersję i datę pokazuje nagłówek),
// bez uwag „⚖️ Uwaga dla prawnika” i bez części wewnętrznej (`publicUntil`). Treść merytoryczna bez zmian.

import { normalizeLegalText, type LegalDocument } from "./legal-documents";

/** Usuwa blok cytatu (`> …`) zaczynający się w linii `start`; zwraca indeks pierwszej linii po nim. */
function skipQuote(lines: readonly string[], start: number): number {
  let i = start;
  while (i < lines.length && /^>/.test(lines[i] as string)) i++;
  return i;
}

export function publicLegalMarkdown(content: string, doc: Pick<LegalDocument, "publicUntil">): string {
  let text = normalizeLegalText(content);
  if (doc.publicUntil) {
    const cut = text.indexOf(`\n${doc.publicUntil}`);
    if (cut >= 0) text = text.slice(0, cut);
  }
  const lines = text.split("\n");
  const out: string[] = [];
  let seenIntroQuote = false;
  for (let i = 0; i < lines.length; ) {
    const line = lines[i] as string;
    if (/^#\s/.test(line) && out.every((l) => l.trim() === "")) {
      i++;
      continue;
    }
    if (/^>/.test(line) && (!seenIntroQuote || /^>\s*⚖️/.test(line))) {
      // Pierwszy cytat w pliku to notka „SZKIC…” — zawsze przed pierwszym nagłówkiem treści.
      if (!/^>\s*⚖️/.test(line)) seenIntroQuote = true;
      i = skipQuote(lines, i);
      continue;
    }
    if (/^Wersja:\s/.test(line)) {
      i++;
      continue;
    }
    if (/^#{2,}\s/.test(line)) seenIntroQuote = true;
    out.push(line);
    i++;
  }
  return `${out
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/(?:\n---\s*)+$/, "")
    .trim()}\n`;
}

/** Kotwica nagłówka: małe litery bez polskich znaków, „§ 1. Postanowienia ogólne” → "1-postanowienia-ogolne". */
export function headingSlug(text: string): string {
  return text
    .toLocaleLowerCase("pl")
    .replace(/ł/g, "l")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** Spis treści: nagłówki H2 (bez znaczników Markdown) z kotwicami. */
export function legalToc(markdown: string): { id: string; text: string }[] {
  const toc: { id: string; text: string }[] = [];
  for (const m of normalizeLegalText(markdown).matchAll(/^##\s+(.+?)\s*$/gm)) {
    const text = (m[1] as string).replace(/[*_`]/g, "");
    toc.push({ id: headingSlug(text), text });
  }
  return toc;
}
