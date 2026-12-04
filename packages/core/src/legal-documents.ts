// Rejestr Dokumentów (Regulamin, Polityka prywatności, Regulamin społeczności, Zastrzeżenia zdrowotne) i zgód.
// Źródło treści: `docs/legal/<plik>.md`. Hash = SHA-256 treści pliku po `normalizeLegalText` — test
// `legal-documents.test.ts` i build web (`apps/web/src/lib/legal.ts`) czerwienieją, gdy plik zmieni się bez
// aktualizacji wpisu tutaj. Nowy hash i wersję wpisuje `pnpm --filter @wydolni/core legal:hash`.
// Akceptacja dokumentu zapisuje (id, version, sha256) — `record_document_acceptance` w bazie.

import { sha256Hex } from "./sha256";

/** Dokumenty z bazy (`legal_document`) + Zastrzeżenia zdrowotne (informacja, bez akceptacji). */
export type LegalDocumentId = "terms" | "privacy_policy" | "community_rules" | "health_disclaimer";

export interface LegalDocument {
  id: LegalDocumentId;
  /** Ścieżka strony publicznej. */
  path: `/${string}`;
  /** Nazwa pliku w `docs/legal/`. */
  file: string;
  /** Wersja z nagłówka pliku („Wersja: szkic 0.1 z 2026-11-02” → "0.1"). */
  version: string;
  /** Data wersji `YYYY-MM-DD`. */
  date: string;
  /** "draft" do czasu przeglądu prawnika i decyzji właścicieli; "final" ustawia właściciel. */
  status: "draft" | "final";
  /** Data wejścia w życie `YYYY-MM-DD` albo null (szkic). */
  effectiveFrom: string | null;
  /** SHA-256 treści pliku (hex). */
  sha256: string;
  /** Czy Użytkownik akceptuje dokument przy rejestracji (umowa). Polityka i Zastrzeżenia to informacja. */
  requiresAcceptance: boolean;
  /** Nagłówek H2, od którego zaczyna się część wewnętrzna (nie pokazujemy jej publicznie). */
  publicUntil?: string;
}

export const LEGAL_DOCUMENTS: readonly LegalDocument[] = [
  {
    id: "terms",
    path: "/regulamin",
    file: "regulamin.md",
    version: "0.2",
    date: "2026-11-16",
    status: "draft",
    effectiveFrom: null,
    sha256: "40225c3a2fe57900130165a15b067114f7512d1739a013af3b34cb07b1560217",
    requiresAcceptance: true,
  },
  {
    id: "privacy_policy",
    path: "/prywatnosc",
    file: "polityka-prywatnosci.md",
    version: "0.4",
    date: "2026-11-29",
    status: "draft",
    effectiveFrom: null,
    sha256: "9cd439eb487d066a2d1520c3138177f352efad48b89e7b6bb95c871ee2f152d1",
    requiresAcceptance: false,
  },
  {
    id: "community_rules",
    path: "/zasady-spolecznosci",
    file: "regulamin-spolecznosci.md",
    version: "0.2",
    date: "2026-11-16",
    status: "draft",
    effectiveFrom: null,
    sha256: "87ed22ae9ec03c819c4474d56c1b1f7bdc26c917c3bb452b11b7f53f316534f3",
    requiresAcceptance: true,
  },
  {
    id: "health_disclaimer",
    path: "/zastrzezenia",
    file: "zastrzezenia-zdrowotne.md",
    version: "0.2",
    date: "2026-11-16",
    status: "draft",
    effectiveFrom: null,
    sha256: "691de6b5e9933966bd54e146bab46095b9594ceaf25da0400daeeacf7c83a2bc",
    requiresAcceptance: false,
    // § 11 (teksty do UI) i § 12 (słownik zakazanych sformułowań) to wytyczne dla zespołu (docs/legal/README.md).
    publicUntil: "## 11.",
  },
];

export function getLegalDocument(id: LegalDocumentId): LegalDocument {
  return LEGAL_DOCUMENTS.find((doc) => doc.id === id) as LegalDocument;
}

/** Dokumenty akceptowane przy rejestracji (F2-1 zapisuje każdy przez `record_document_acceptance`). */
export const ACCEPTANCE_DOCUMENTS: readonly LegalDocument[] = LEGAL_DOCUMENTS.filter((doc) => doc.requiresAcceptance);

/**
 * Dokumenty, których akceptację zapisujemy (`legal_events`): umowa (Regulamin, Regulamin społeczności) i potwierdzenie
 * zapoznania się z Polityką prywatności (macierz DOK-AKCEPT-001). Zastrzeżenia to informacja — bez zapisu.
 */
export const RECORDED_DOCUMENTS: readonly LegalDocument[] = LEGAL_DOCUMENTS.filter(
  (doc) => doc.requiresAcceptance || doc.id === "privacy_policy",
);

/** Wpis akceptacji z bazy (`legal_events`: document, document_version, document_hash). */
export interface DocumentAcceptance {
  document: string | null;
  document_version: string | null;
  document_hash: string | null;
}

/**
 * Dokumenty bez akceptacji bieżącej wersji: brak wpisu z tym samym id, wersją i hashem (zmiana treści albo
 * wersji = ponowna akceptacja). Kolejność jak w `documents`.
 */
export function missingAcceptances(
  accepted: readonly DocumentAcceptance[],
  documents: readonly LegalDocument[] = RECORDED_DOCUMENTS,
): LegalDocument[] {
  return documents.filter(
    (doc) =>
      !accepted.some(
        (row) =>
          row.document === doc.id && row.document_version === doc.version && row.document_hash?.toLowerCase() === doc.sha256,
      ),
  );
}

/** Ujednolicenie przed hashem: bez BOM i z końcami linii LF (checkout na Windows może dać CRLF). */
export function normalizeLegalText(text: string): string {
  return text.replace(/^﻿/, "").replace(/\r\n?/g, "\n");
}

/** SHA-256 treści dokumentu (po normalizacji). */
export function legalDocumentHash(content: string): string {
  return sha256Hex(normalizeLegalText(content));
}

/** Linia „Wersja: szkic 0.1 z 2026-11-02 · Obowiązuje od: …” z nagłówka pliku. */
export function parseVersionLine(content: string): { version: string; date: string; draft: boolean } | null {
  const m = /^Wersja:\s*(szkic\s+)?([0-9][0-9.]*)\s+z\s+(\d{4}-\d{2}-\d{2})/m.exec(normalizeLegalText(content));
  if (!m) return null;
  return { version: m[2] as string, date: m[3] as string, draft: Boolean(m[1]) };
}

const PLACEHOLDER = /\[DO (?:UZUPEŁNIENIA|DECYZJI)\b/g;

/** Liczba znaczników `[DO UZUPEŁNIENIA: …]` i `[DO DECYZJI: …]` w treści. */
export function countPlaceholders(content: string): number {
  return (content.match(PLACEHOLDER) ?? []).length;
}

/** Wartość flagi środowiska `LEGAL_DOCS_FINAL` — tylko dokładnie "true" ją włącza (fail-closed). */
export const isLegalFlagOn = (flag: string | undefined | null) => flag === "true";

/** Czy pokazać baner „Wersja robocza”: dopóki flaga nie jest "true" albo dokument ma status szkicu. */
export function isLegalDraft(doc: Pick<LegalDocument, "status">, finalFlag: string | undefined | null): boolean {
  return !isLegalFlagOn(finalFlag) || doc.status !== "final";
}

export interface LegalGateInput {
  /** `process.env.LEGAL_DOCS_FINAL`. */
  finalFlag: string | undefined | null;
  /** Treść plików (id → tekst). Brak treści dokumentu wymagającego akceptacji = blokada. */
  contents: Partial<Record<LegalDocumentId, string>>;
  documents?: readonly LegalDocument[];
}

/**
 * Bramka publikacji Dokumentów (fail-closed): lista powodów, dla których rejestracja w produkcji musi pozostać
 * zamknięta. Pusta lista = dokumenty są finalne, kompletne i zgodne z rejestrem. Komunikaty dla właścicieli (PL).
 */
export function legalGateBlockers({ finalFlag, contents, documents = LEGAL_DOCUMENTS }: LegalGateInput): string[] {
  const blockers: string[] = [];
  if (!isLegalFlagOn(finalFlag)) blockers.push('LEGAL_DOCS_FINAL: flaga nie jest ustawiona na "true".');
  for (const doc of documents) {
    if (doc.status !== "final") blockers.push(`${doc.id}: dokument ma status wersji roboczej.`);
    if (!doc.effectiveFrom) blockers.push(`${doc.id}: brak daty wejścia w życie.`);
    const content = contents[doc.id];
    if (content === undefined) {
      blockers.push(`${doc.id}: brak treści pliku ${doc.file}.`);
      continue;
    }
    if (legalDocumentHash(content) !== doc.sha256) blockers.push(`${doc.id}: treść pliku różni się od hasha w rejestrze.`);
    const header = parseVersionLine(content);
    if (!header || header.version !== doc.version || header.date !== doc.date) {
      blockers.push(`${doc.id}: wersja lub data w pliku różni się od rejestru.`);
    } else if (header.draft) {
      blockers.push(`${doc.id}: nagłówek pliku oznacza szkic.`);
    }
    const placeholders = countPlaceholders(content);
    if (placeholders > 0) blockers.push(`${doc.id}: ${placeholders} miejsc do uzupełnienia lub decyzji.`);
    if (/⚖️\s*Uwaga dla prawnika/.test(content)) blockers.push(`${doc.id}: zostały uwagi dla prawnika.`);
  }
  return blockers;
}

// ---------------------------------------------------------------------------------------------------------------
// Zgody (Polityka prywatności § 5, Regulamin § 7). Cele = enum `consent_purpose` w bazie.
// ---------------------------------------------------------------------------------------------------------------

/** Zgody, które Użytkownik widzi dziś w Serwisie (podzbiór `consent_purpose`). */
export type ConsentPurpose = "health_data" | "nutrition_data" | "marketing_email" | "ai_features";

export interface ConsentDefinition {
  purpose: ConsentPurpose;
  /** Zgoda na Dane o zdrowiu (art. 9 RODO) — wyraźna, osobna, domyślnie pusta. */
  article9: boolean;
  /** Dokument opisujący zgodę; jego wersja trafia do `consents.document_version`. */
  document: LegalDocumentId;
  /**
   * Zgoda wyrażana w miejscu funkcji (np. ekran Asystenta), a w Ustawieniach widoczna dopiero po jej wyrażeniu —
   * żeby ją wycofać. Użytkownik bez dostępu do funkcji jej nie widzi.
   */
  inFeature?: boolean;
}

/** Wszystkie zgody są domyślnie niewyrażone (pole puste). Kolejność = kolejność w Ustawieniach. */
export const CONSENTS = [
  { purpose: "health_data", article9: true, document: "privacy_policy" },
  { purpose: "nutrition_data", article9: true, document: "privacy_policy" },
  { purpose: "marketing_email", article9: false, document: "privacy_policy" },
  // Funkcje AI (Asystent, posiłek z opisu lub zdjęcia): dane, także o zdrowiu, idą do dostawcy modelu (Polityka § 7a).
  // Nigdy Dane ze Stravy. Treść zgody jest wyraźna (obejmuje Dane o zdrowiu), ale `article9` = false, bo zgoda nie
  // otwiera żadnego modułu z kolekcjami danych (consent-scope) — zamyka tylko wysyłkę do dostawcy modelu.
  { purpose: "ai_features", article9: false, document: "privacy_policy", inFeature: true },
] as const satisfies readonly ConsentDefinition[];

/** Czy pokazać zgodę w Ustawieniach (zgody „w funkcji” — dopiero po wyrażeniu, żeby dało się je wycofać). */
export function consentListed(purpose: ConsentPurpose, granted: boolean): boolean {
  const def: ConsentDefinition = CONSENTS.find((c) => c.purpose === purpose) as ConsentDefinition;
  return !def.inFeature || granted;
}

/** Wersja treści zgody zapisywana przy jej wyrażeniu lub wycofaniu: `<dokument>@<wersja>`. */
export function consentDocumentVersion(purpose: ConsentPurpose): string {
  const def = CONSENTS.find((c) => c.purpose === purpose) as ConsentDefinition;
  const doc = getLegalDocument(def.document);
  return `${doc.id}@${doc.version}`;
}
