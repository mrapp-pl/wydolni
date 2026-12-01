// Dokumenty (Regulamin, Polityka prywatności, Regulamin społeczności, Zastrzeżenia zdrowotne) z `docs/legal/*.md`,
// czytane synchronicznie przy budowie (SSG). Tylko serwer. Build się wywraca, gdy treść pliku nie zgadza się
// z hashem w rejestrze (@wydolni/core/legal-documents) — wersja i hash akceptacji muszą opisywać to, co widać.

import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { Marked, type Tokens } from "marked";
import {
  getLegalDocument,
  isLegalDraft,
  LEGAL_DOCUMENTS,
  legalDocumentHash,
  legalGateBlockers as coreLegalGateBlockers,
  type LegalDocument,
  type LegalDocumentId,
} from "@wydolni/core/legal-documents";
import { headingSlug, legalToc, publicLegalMarkdown } from "@wydolni/core/legal-markdown";

function findRepoRoot(start: string): string {
  let dir = resolve(start);
  for (;;) {
    if (existsSync(join(dir, "pnpm-workspace.yaml"))) return dir;
    const parent = dirname(dir);
    if (parent === dir) return resolve(start);
    dir = parent;
  }
}

const legalDir = () => process.env.WYDOLNI_LEGAL_DIR ?? join(findRepoRoot(process.cwd()), "docs", "legal");

/** Surowa treść pliku Dokumentu albo null, gdy pliku nie ma. */
export function readLegalContent(doc: LegalDocument): string | null {
  const file = join(legalDir(), doc.file);
  return existsSync(file) ? readFileSync(file, "utf8") : null;
}

/** Flaga środowiska — tylko "true" uznaje Dokumenty za finalne (fail-closed). */
export const legalFinalFlag = () => process.env.LEGAL_DOCS_FINAL;

/**
 * Bramka publikacji Dokumentów dla rejestracji (F2-1): pusta lista = można otworzyć rejestrację w produkcji.
 * Każdy wpis to powód (PL) dla właścicieli. Fail-closed: brak flagi, szkic, braki w treści → blokada.
 */
export function legalGateBlockers(): string[] {
  const contents: Partial<Record<LegalDocumentId, string>> = {};
  for (const doc of LEGAL_DOCUMENTS) {
    const content = readLegalContent(doc);
    if (content !== null) contents[doc.id] = content;
  }
  return coreLegalGateBlockers({ finalFlag: legalFinalFlag(), contents });
}

const escapeHtml = (text: string) =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Dozwolone adresy linków: http(s), mailto, ścieżki względne i kotwice (jak na blogu). */
const safeHref = (href: string) => /^(https?:\/\/|mailto:|\/(?!\/)|#)/i.test(href.trim());

/** Wzmianka o pliku innego Dokumentu (`regulamin-spolecznosci.md`) → link do jego strony. */
const docByFile = new Map(LEGAL_DOCUMENTS.map((doc) => [doc.file, doc.path]));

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
    heading({ tokens, depth, text }: Tokens.Heading) {
      const inner = this.parser.parseInline(tokens);
      const id = depth === 2 ? ` id="${headingSlug(text.replace(/[*_`]/g, ""))}"` : "";
      return `<h${depth}${id}>${inner}</h${depth}>\n`;
    },
    codespan({ text }: Tokens.Codespan) {
      const path = docByFile.get(text);
      return path ? `<a href="${path}">${escapeHtml(text)}</a>` : `<code>${escapeHtml(text)}</code>`;
    },
    table(token: Tokens.Table) {
      const cell = (c: Tokens.TableCell, tag: "th" | "td") => `<${tag}>${this.parser.parseInline(c.tokens)}</${tag}>`;
      const head = `<tr>${token.header.map((c) => cell(c, "th")).join("")}</tr>`;
      const body = token.rows.map((row) => `<tr>${row.map((c) => cell(c, "td")).join("")}</tr>`).join("");
      // Szeroka tabela przewija się w poziomie w swoim pudełku, a nie całą stronę (375 px).
      // Nazwa regionu z nagłówków kolumn — bez niej czytnik ekranu nie odróżni kilku tabel na jednej stronie.
      const name = escapeHtml(`Tabela: ${token.header.map((c) => c.text.replace(/[*_`]/g, "")).join(", ")}`);
      return `<div class="legal-table" role="region" tabindex="0" aria-label="${name}"><table><thead>${head}</thead><tbody>${body}</tbody></table></div>\n`;
    },
  },
});

/** Znaczniki szkicu `[DO UZUPEŁNIENIA: …]` / `[DO DECYZJI: …]` wyróżnione, żeby czytelnik widział luki. */
const markPlaceholders = (html: string) =>
  html.replace(/\[(DO (?:UZUPEŁNIENIA|DECYZJI)[^\]<]*)\]/g, '<mark class="legal-placeholder">[$1]</mark>');

/** Markdown Dokumentu → HTML (surowy HTML i obrazy wyłączone, niebezpieczne adresy linków zostają tekstem). */
export function renderLegalMarkdown(markdown: string): string {
  return markPlaceholders(marked.parse(markdown, { async: false }));
}

export interface LoadedLegalDocument {
  doc: LegalDocument;
  html: string;
  toc: { id: string; text: string }[];
  draft: boolean;
}

/** Dokument gotowy do strony: publiczna część jako HTML, spis treści i stan „wersja robocza”. */
export function loadLegalDocument(id: LegalDocumentId): LoadedLegalDocument {
  const doc = getLegalDocument(id);
  const content = readLegalContent(doc);
  if (content === null) throw new Error(`Brak pliku Dokumentu docs/legal/${doc.file}`);
  const hash = legalDocumentHash(content);
  if (hash !== doc.sha256) {
    throw new Error(
      `docs/legal/${doc.file}: treść różni się od rejestru (sha256 ${hash}). Uruchom \`pnpm --filter @wydolni/core legal:hash\`.`,
    );
  }
  const markdown = publicLegalMarkdown(content, doc);
  return {
    doc,
    html: renderLegalMarkdown(markdown),
    toc: legalToc(markdown),
    draft: isLegalDraft(doc, legalFinalFlag()),
  };
}

/** Czy pokazywać Dokumenty jako wersję roboczą (wspólne dla wszystkich — flaga albo status w rejestrze). */
export const legalDocsDraft = () => LEGAL_DOCUMENTS.some((doc) => isLegalDraft(doc, legalFinalFlag()));
