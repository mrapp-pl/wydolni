// Kontroler: bramki deterministyczne dla szkicu (kod, nie AI). Zasady: docs/research/prawo_i_licencje.md § 2.2 i § 8.3.
// Czysta funkcja — CLI (`pnpm --filter @wydolni/agents check`) i panel admina wołają to samo.

import { parsePost, type PostFrontmatter } from "./content";
import { similarity, words, type Fingerprint } from "./fingerprint";
import {
  countWords,
  extractImages,
  extractLinks,
  hostOf,
  isListSection,
  listItems,
  normalizeUrl,
  splitSections,
  toPlainText,
  type Section,
} from "./markdown";
import { FORBIDDEN_MEDICAL, RULES } from "./rules";

export const GATE_IDS = [
  "frontmatter",
  "ai_label",
  "sources",
  "quotes",
  "images",
  "forbidden",
  "similarity",
  "headings",
  "mirror",
] as const;
export type GateId = (typeof GATE_IDS)[number];
export type GateStatus = "ok" | "warn" | "error";
export type GateIssue = { level: "warn" | "error"; message: string };
export type Gate = { id: GateId; status: GateStatus; issues: GateIssue[] };
export type CheckReport = { ok: boolean; errors: number; warnings: number; gates: Gate[] };

export type CheckOptions = {
  /** Odciski pobranych źródeł (z `check --fetch` albo zwiadowcy). */
  fingerprints?: Fingerprint[];
  /** Tytuły źródeł ze skrzynki zwiadowcy — śródtytuły nie mogą ich powtarzać. */
  sourceTitles?: string[];
  /** Hosty polskich portali biegowych (konkurencja). */
  portalHosts?: string[];
};

const SOURCES_LINE = /^\s*\**\s*Źródła\s*:?\s*\**\s*:?/i;

class GateBuilder {
  issues: GateIssue[] = [];
  constructor(readonly id: GateId) {}
  error(message: string) {
    this.issues.push({ level: "error", message });
  }
  warn(message: string) {
    this.issues.push({ level: "warn", message });
  }
  build(): Gate {
    const status: GateStatus = this.issues.some((i) => i.level === "error")
      ? "error"
      : this.issues.length > 0
        ? "warn"
        : "ok";
    return { id: this.id, status, issues: this.issues };
  }
}

const label = (section: Section) => (section.heading ? `„${section.heading}”` : "wstęp");
const sectionText = (section: Section) => section.lines.join("\n");

/** Cytaty w tekście (bez tekstów linków — tam wolno podać tytuł źródła). */
export function findQuotes(markdown: string): string[] {
  const plain = toPlainText(markdown, { keepLinkText: false });
  const quotes: string[] = [];
  for (const m of plain.matchAll(/„([^”"“]+)[”"“]|“([^”]+)”|«([^»]+)»|"([^"\n]+)"/g)) {
    quotes.push((m[1] ?? m[2] ?? m[3] ?? m[4] ?? "").trim());
  }
  for (const line of markdown.split(/\r?\n/)) {
    if (/^\s{0,3}>\s?/.test(line)) quotes.push(toPlainText(line.replace(/^\s{0,3}>\s?/, ""), { keepLinkText: false }).trim());
  }
  return quotes.filter((q) => q.length > 0);
}

/** Tekst do porównania ze źródłem: bez tekstów linków, adresów i cytatów (cytaty ma osobna bramka). */
function comparableText(markdown: string): string {
  return toPlainText(markdown, { keepLinkText: false })
    .replace(/„[^”"“]*[”"“]|“[^”]*”|«[^»]*»|"[^"\n]*"/g, " ")
    .replace(SOURCES_LINE, " ");
}

function jaccard(a: string, b: string): number {
  const A = new Set(words(a).filter((w) => w.length > 2));
  const B = new Set(words(b).filter((w) => w.length > 2));
  if (A.size === 0 || B.size === 0) return 0;
  let inter = 0;
  for (const w of A) if (B.has(w)) inter++;
  return inter / (A.size + B.size - inter);
}

/** Tytuł źródła z tekstu linku „Bieganie.pl: „Tytuł”” → „Tytuł”. */
function titleFromLinkText(text: string): string {
  const quoted = /„([^”]+)”|"([^"]+)"/.exec(text);
  if (quoted) return quoted[1] ?? quoted[2] ?? "";
  const colon = text.indexOf(":");
  return colon >= 0 ? text.slice(colon + 1) : text;
}

function checkFrontmatter(fm: PostFrontmatter | null, errors: string[]): Gate {
  const g = new GateBuilder("frontmatter");
  for (const e of errors) g.error(e);
  if (fm) {
    if (fm.status === "published") g.warn("szkic ma już status published");
    if (fm.summary.length > RULES.summaryWarnLength) {
      g.warn(`streszczenie ma ${fm.summary.length} znaków — wyszukiwarki pokażą ok. ${RULES.summaryWarnLength}`);
    }
    if (fm.title.length > RULES.titleWarnLength) g.warn(`tytuł ma ${fm.title.length} znaków (zalecane ≤ ${RULES.titleWarnLength})`);
  }
  return g.build();
}

function checkAiLabel(fm: PostFrontmatter | null): Gate {
  const g = new GateBuilder("ai_label");
  if (!fm) g.error("brak frontmatter — nie da się sprawdzić etykiety AI");
  else if (fm.ai_assisted !== true) {
    g.error("ai_assisted musi mieć wartość true — strona pokaże dopisek „Przygotowane z pomocą AI, sprawdzone przez redakcję”");
  }
  return g.build();
}

function checkSources(fm: PostFrontmatter | null, sections: Section[], body: string): Gate {
  const g = new GateBuilder("sources");
  const declared = new Map((fm?.sources ?? []).map((s) => [normalizeUrl(s.url), s]));
  const used = new Set<string>();

  for (const link of extractLinks(body)) {
    if (!/^https?:\/\//i.test(link.url)) continue; // linki wewnętrzne (/kalkulatory) nie są źródłami
    const key = normalizeUrl(link.url);
    used.add(key);
    const source = declared.get(key);
    if (!source) {
      g.error(`link ${link.url} nie ma wpisu w sources (nazwa, adres, data dostępu)`);
      continue;
    }
    const nameWords = words(source.name);
    const context = words(`${link.text} ${toPlainText(link.line)}`).join(" ");
    if (nameWords.length > 0 && !context.includes(nameWords.join(" "))) {
      g.error(`link do ${hostOf(link.url)} bez nazwy źródła „${source.name}” w tekście linku lub punktu`);
    }
  }

  for (const section of sections) {
    if (!section.heading) continue;
    const text = sectionText(section);
    if (isListSection(section.lines)) {
      listItems(section.lines).forEach((item, index) => {
        if (!extractLinks(item).some((l) => /^https?:\/\//i.test(l.url))) {
          g.error(`${label(section)}, punkt ${index + 1}: brak linku do źródła`);
        }
      });
      continue;
    }
    const sourceLine = section.lines.find((l) => SOURCES_LINE.test(l));
    const links = sourceLine ? extractLinks(sourceLine).filter((l) => /^https?:\/\//i.test(l.url)) : [];
    if (links.length === 0) {
      g.error(`${label(section)}: brak linii „**Źródła:**” z linkiem`);
    } else if (new Set(links.map((l) => normalizeUrl(l.url))).size < 2) {
      g.warn(`${label(section)}: tylko jedno źródło (zasada redakcji: co najmniej 2, w tym pierwotne)`);
    }
    if (countWords(toPlainText(text)) < 15) g.warn(`${label(section)}: bardzo krótka sekcja`);
  }

  for (const [key, source] of declared) {
    if (!used.has(key)) g.warn(`źródło „${source.name}” (${source.url}) jest w sources, ale nie ma linku w treści`);
  }
  return g.build();
}

function checkQuotes(body: string): Gate {
  const g = new GateBuilder("quotes");
  for (const quote of findQuotes(body)) {
    const n = countWords(quote);
    if (n > RULES.maxQuoteWords) {
      g.error(`cytat ma ${n} słów (limit ${RULES.maxQuoteWords}): „${quote.slice(0, 60)}${quote.length > 60 ? "…" : ""}”`);
    }
  }
  return g.build();
}

function checkImages(body: string): Gate {
  const g = new GateBuilder("images");
  for (const image of extractImages(body)) {
    const host = hostOf(image.url);
    const own = image.url.startsWith("/") || (host !== null && (RULES.ownImageHosts as readonly string[]).includes(host));
    if (!own) g.error(`obraz z obcej domeny: ${image.url} — zero cudzych zdjęć (§ 8.3 pkt 6)`);
  }
  for (const m of body.matchAll(/<img\b[^>]*>/gi)) g.error(`znacznik HTML obrazu: ${m[0].slice(0, 60)}`);
  return g.build();
}

function checkForbidden(fm: PostFrontmatter | null, body: string): Gate {
  const g = new GateBuilder("forbidden");
  const text = `${fm?.title ?? ""}\n${fm?.summary ?? ""}\n${toPlainText(body, { keepLinkText: false })}`.toLowerCase();
  for (const rule of FORBIDDEN_MEDICAL) {
    const m = rule.pattern.exec(text);
    if (m) g.error(`słowo zakazane (${rule.reason}): „${m[0]}”`);
  }
  return g.build();
}

function checkSimilarity(sections: Section[], fingerprints: Fingerprint[], fm: PostFrontmatter | null): Gate {
  const g = new GateBuilder("similarity");
  const byUrl = new Map(fingerprints.map((f) => [normalizeUrl(f.url), f]));
  for (const source of fm?.sources ?? []) {
    if (!byUrl.has(normalizeUrl(source.url))) {
      g.warn(`brak odcisku źródła „${source.name}” — uruchom check --fetch (albo źródło blokuje pobieranie)`);
    }
  }
  for (const section of sections) {
    const text = comparableText(sectionText(section));
    for (const fp of fingerprints) {
      const s = similarity(text, fp);
      if (s.shingles === 0) continue;
      const pct = Math.round(s.containment * 100);
      const where = `${label(section)} ↔ ${hostOf(fp.url) ?? fp.url}`;
      if (s.containment >= RULES.similarityError || s.longestRunWords >= RULES.copiedRunError) {
        g.error(`${where}: ${pct}% wspólnych 5-gramów, najdłuższy przepisany ciąg ${s.longestRunWords} słów — napisz własnymi słowami`);
      } else if (s.containment >= RULES.similarityWarn || s.longestRunWords >= RULES.copiedRunWarn) {
        g.warn(`${where}: ${pct}% wspólnych 5-gramów, najdłuższy wspólny ciąg ${s.longestRunWords} słów`);
      }
    }
  }
  return g.build();
}

function checkHeadings(fm: PostFrontmatter | null, sections: Section[], body: string, sourceTitles: string[]): Gate {
  const g = new GateBuilder("headings");
  const titles = [
    ...sourceTitles,
    ...extractLinks(body)
      .map((l) => titleFromLinkText(l.text))
      .filter((t) => words(t).length >= 3),
  ];
  const ours = [...(fm ? [fm.title] : []), ...sections.filter((s) => s.heading).map((s) => s.heading)];
  for (const heading of ours) {
    for (const title of titles) {
      const score = jaccard(heading, title);
      if (score >= RULES.headingSimilarityError) {
        g.error(`tytuł „${heading}” za bardzo przypomina tytuł źródła „${title}” (${Math.round(score * 100)}%)`);
        break;
      }
    }
  }
  if (/^#\s/m.test(body)) g.warn("treść ma nagłówek H1 — tytuł wpisu jest we frontmatter, w treści używaj ##");
  return g.build();
}

function checkMirror(sections: Section[], body: string, portalHosts: string[]): Gate {
  const g = new GateBuilder("mirror");
  const isPortal = (url: string) => {
    const host = hostOf(url);
    return host !== null && portalHosts.some((p) => host === p || host.endsWith(`.${p}`));
  };
  const counts = new Map<string, number>();
  for (const link of extractLinks(body)) {
    if (!isPortal(link.url)) continue;
    const host = hostOf(link.url) ?? "";
    counts.set(host, (counts.get(host) ?? 0) + 1);
  }
  for (const [host, n] of counts) {
    if (n > RULES.maxLinksPerPortal) g.warn(`${n} linków do ${host} — najwyżej ${RULES.maxLinksPerPortal} (bez systematycznego lustra)`);
  }
  for (const section of sections) {
    if (!section.heading || isListSection(section.lines)) continue;
    const links = extractLinks(sectionText(section)).filter((l) => /^https?:\/\//i.test(l.url));
    if (links.length > 0 && links.every((l) => isPortal(l.url))) {
      g.warn(`${label(section)}: tylko portale biegowe — dodaj źródło pierwotne (organizator, federacja, wyniki)`);
    }
  }
  return g.build();
}

/** Wszystkie bramki dla tekstu szkicu (frontmatter + Markdown). */
export function checkDraft(text: string, options: CheckOptions = {}): CheckReport {
  const parsed = parsePost(text);
  const fm = parsed.ok ? parsed.post.frontmatter : null;
  const body = parsed.ok ? parsed.post.body : parsed.body;
  const sections = splitSections(body);

  const gates: Gate[] = [
    checkFrontmatter(fm, parsed.ok ? [] : parsed.errors),
    checkAiLabel(fm),
    checkSources(fm, sections, body),
    checkQuotes(body),
    checkImages(body),
    checkForbidden(fm, body),
    checkSimilarity(sections, options.fingerprints ?? [], fm),
    checkHeadings(fm, sections, body, options.sourceTitles ?? []),
    checkMirror(sections, body, options.portalHosts ?? []),
  ];
  const errors = gates.reduce((n, g) => n + g.issues.filter((i) => i.level === "error").length, 0);
  const warnings = gates.reduce((n, g) => n + g.issues.filter((i) => i.level === "warn").length, 0);
  return { ok: errors === 0, errors, warnings, gates };
}

const GATE_LABELS: Record<GateId, string> = {
  frontmatter: "Wymagane pola frontmatter",
  ai_label: "Etykieta AI",
  sources: "Linki i nazwy źródeł",
  quotes: `Cytaty ≤ ${RULES.maxQuoteWords} słów`,
  images: "Brak cudzych obrazów",
  forbidden: "Słowa zakazane (medyczne)",
  similarity: "Podobieństwo do źródeł",
  headings: "Własne tytuły",
  mirror: "Bez lustra portali",
};

/** Raport tekstowy dla CLI. */
export function formatReport(report: CheckReport): string {
  const icon: Record<GateStatus, string> = { ok: "OK  ", warn: "UWAG", error: "BŁĄD" };
  const lines = report.gates.flatMap((g) => [
    `[${icon[g.status]}] ${GATE_LABELS[g.id]}`,
    ...g.issues.map((i) => `       ${i.level === "error" ? "✗" : "!"} ${i.message}`),
  ]);
  lines.push("", report.ok ? `Wynik: OK (ostrzeżenia: ${report.warnings})` : `Wynik: ${report.errors} błędów, ${report.warnings} ostrzeżeń`);
  return lines.join("\n");
}
