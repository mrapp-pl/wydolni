import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { consentListed,
  ACCEPTANCE_DOCUMENTS,
  CONSENTS,
  consentDocumentVersion,
  countPlaceholders,
  getLegalDocument,
  isLegalDraft,
  isLegalFlagOn,
  LEGAL_DOCUMENTS,
  legalDocumentHash,
  legalGateBlockers,
  missingAcceptances,
  normalizeLegalText,
  parseVersionLine,
  RECORDED_DOCUMENTS,
  type DocumentAcceptance,
  type LegalDocument,
  type LegalDocumentId,
} from "./legal-documents";
import { headingSlug, legalToc, publicLegalMarkdown } from "./legal-markdown";
import { sha256Hex } from "./sha256";

const LEGAL_DIR = new URL("../../../docs/legal/", import.meta.url);
const read = (file: string) => readFileSync(new URL(file, LEGAL_DIR), "utf8");
const contents = Object.fromEntries(LEGAL_DOCUMENTS.map((d) => [d.id, read(d.file)])) as Record<LegalDocumentId, string>;

describe("sha256Hex", () => {
  it.each(["", "abc", "Zażółć gęślą jaźń ⚖️ 🏃", "a".repeat(55), "b".repeat(56), "c".repeat(64), "d".repeat(1000)])(
    "zgadza się z node:crypto dla %#",
    (text) => {
      expect(sha256Hex(text)).toBe(createHash("sha256").update(text, "utf8").digest("hex"));
    },
  );

  it("wektor testowy NIST dla „abc”", () => {
    expect(sha256Hex("abc")).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  });
});

describe("rejestr Dokumentów (zapadka parzystości z docs/legal)", () => {
  it.each(LEGAL_DOCUMENTS.map((d) => [d.id, d] as const))("%s: hash = SHA-256 pliku (uruchom `pnpm --filter @wydolni/core legal:hash`)", (_id, doc) => {
    expect(legalDocumentHash(contents[doc.id])).toBe(doc.sha256);
  });

  it.each(LEGAL_DOCUMENTS.map((d) => [d.id, d] as const))("%s: wersja i data jak w nagłówku pliku", (_id, doc) => {
    const header = parseVersionLine(contents[doc.id]);
    expect(header).toEqual({ version: doc.version, date: doc.date, draft: doc.status === "draft" });
  });

  it("id i ścieżki są unikalne; akceptacji wymagają Regulamin i Regulamin społeczności", () => {
    expect(new Set(LEGAL_DOCUMENTS.map((d) => d.id)).size).toBe(LEGAL_DOCUMENTS.length);
    expect(new Set(LEGAL_DOCUMENTS.map((d) => d.path)).size).toBe(LEGAL_DOCUMENTS.length);
    expect(ACCEPTANCE_DOCUMENTS.map((d) => d.id)).toEqual(["terms", "community_rules"]);
  });

  it("dokumenty akceptowane mają odpowiednik w enumie bazy `legal_document`", () => {
    const sql = readFileSync(new URL("../../../supabase/migrations/20261102120000_initial_schema.sql", import.meta.url), "utf8");
    const values = /create type public\.legal_document as enum \(([^)]*)\)/.exec(sql)?.[1] ?? "";
    for (const doc of RECORDED_DOCUMENTS) expect(values).toContain(`'${doc.id}'`);
  });

  it("zapisujemy akceptację Regulaminu, Polityki i Regulaminu społeczności, bez Zastrzeżeń", () => {
    expect(RECORDED_DOCUMENTS.map((d) => d.id)).toEqual(["terms", "privacy_policy", "community_rules"]);
  });
});

describe("missingAcceptances", () => {
  const row = (doc: LegalDocument, patch: Partial<DocumentAcceptance> = {}): DocumentAcceptance => ({
    document: doc.id,
    document_version: doc.version,
    document_hash: doc.sha256,
    ...patch,
  });
  const terms = getLegalDocument("terms");
  const privacy = getLegalDocument("privacy_policy");
  const community = getLegalDocument("community_rules");

  it("bez wpisów brakuje wszystkich dokumentów w kolejności rejestru", () => {
    expect(missingAcceptances([]).map((d) => d.id)).toEqual(["terms", "privacy_policy", "community_rules"]);
  });

  it("komplet bieżących wersji = nic do akceptacji; hash porównany bez względu na wielkość liter", () => {
    expect(missingAcceptances([row(terms), row(privacy, { document_hash: privacy.sha256.toUpperCase() }), row(community)])).toEqual([]);
  });

  it("inna wersja albo inny hash = trzeba zaakceptować ponownie", () => {
    const missing = missingAcceptances([
      row(terms, { document_version: "0.0" }),
      row(privacy, { document_hash: "0".repeat(64) }),
      row(community),
    ]);
    expect(missing.map((d) => d.id)).toEqual(["terms", "privacy_policy"]);
  });

  it("wpisy bez dokumentu (inne zdarzenia RODO) nie liczą się jako akceptacja", () => {
    expect(missingAcceptances([{ document: null, document_version: null, document_hash: null }])).toHaveLength(3);
  });

  it("cele zgód istnieją w enumie bazy `consent_purpose`", () => {
    const sql = readFileSync(new URL("../../../supabase/migrations/20261102120000_initial_schema.sql", import.meta.url), "utf8");
    const values = /create type public\.consent_purpose as enum \(([\s\S]*?)\);/.exec(sql)?.[1] ?? "";
    for (const c of CONSENTS) expect(values).toContain(`'${c.purpose}'`);
  });
});

describe("normalizacja i nagłówek", () => {
  it("CRLF i BOM nie zmieniają hasha", () => {
    expect(legalDocumentHash("﻿a\r\nb\rc\n")).toBe(legalDocumentHash("a\nb\nc\n"));
    expect(normalizeLegalText("x\r\ny")).toBe("x\ny");
  });

  it("czyta linię wersji szkicu i wersji finalnej", () => {
    expect(parseVersionLine("# T\n\nWersja: szkic 0.1 z 2026-11-02 · Obowiązuje od: …")).toEqual({ version: "0.1", date: "2026-11-02", draft: true });
    expect(parseVersionLine("Wersja: 1.0 z 2027-01-15 · Obowiązuje od: 2027-02-01")).toEqual({ version: "1.0", date: "2027-01-15", draft: false });
    expect(parseVersionLine("bez wersji")).toBeNull();
  });

  it("liczy znaczniki do uzupełnienia i decyzji", () => {
    expect(countPlaceholders("[DO UZUPEŁNIENIA: e-mail] i [DO DECYZJI: 14 dni], [DO ZROBIENIA]")).toBe(2);
  });
});

describe("baner wersji roboczej i bramka publikacji (fail-closed)", () => {
  const finalDoc = (content: string): LegalDocument => ({
    id: "terms",
    path: "/regulamin",
    file: "regulamin.md",
    version: "1.0",
    date: "2027-01-15",
    status: "final",
    effectiveFrom: "2027-02-01",
    sha256: legalDocumentHash(content),
    requiresAcceptance: true,
  });
  const finalContent = "# Regulamin\n\nWersja: 1.0 z 2027-01-15 · Obowiązuje od: 2027-02-01\n\n## § 1. Treść\n\nGotowe.\n";

  it("flaga włącza się tylko dokładnym „true”", () => {
    expect(isLegalFlagOn("true")).toBe(true);
    for (const v of [undefined, null, "", "TRUE", "1", "yes", " true"]) expect(isLegalFlagOn(v)).toBe(false);
  });

  it("baner widać, dopóki flaga nie jest „true” albo dokument jest szkicem", () => {
    expect(isLegalDraft({ status: "final" }, undefined)).toBe(true);
    expect(isLegalDraft({ status: "draft" }, "true")).toBe(true);
    expect(isLegalDraft({ status: "final" }, "true")).toBe(false);
  });

  it("dzisiejsze szkice blokują rejestrację (z flagą i bez)", () => {
    expect(legalGateBlockers({ finalFlag: undefined, contents }).length).toBeGreaterThan(0);
    const withFlag = legalGateBlockers({ finalFlag: "true", contents });
    expect(withFlag).toContain("terms: dokument ma status wersji roboczej.");
    expect(withFlag.some((b) => b.startsWith("privacy_policy:") && b.includes("miejsc do uzupełnienia"))).toBe(true);
  });

  it("brak treści pliku też blokuje", () => {
    expect(legalGateBlockers({ finalFlag: "true", contents: {}, documents: [finalDoc(finalContent)] })).toEqual([
      "terms: brak treści pliku regulamin.md.",
    ]);
  });

  it("finalny, kompletny dokument zgodny z rejestrem i flaga „true” = pusta lista", () => {
    const doc = finalDoc(finalContent);
    expect(legalGateBlockers({ finalFlag: "true", contents: { terms: finalContent }, documents: [doc] })).toEqual([]);
    expect(legalGateBlockers({ finalFlag: "false", contents: { terms: finalContent }, documents: [doc] })).toHaveLength(1);
  });

  it("zmiana treści po wpisaniu hasha, znaczniki i uwagi dla prawnika blokują", () => {
    const doc = finalDoc(finalContent);
    const changed = `${finalContent}\n[DO DECYZJI: termin]\n\n> ⚖️ Uwaga dla prawnika: ?\n`;
    expect(legalGateBlockers({ finalFlag: "true", contents: { terms: changed }, documents: [doc] })).toEqual([
      "terms: treść pliku różni się od hasha w rejestrze.",
      "terms: 1 miejsc do uzupełnienia lub decyzji.",
      "terms: zostały uwagi dla prawnika.",
    ]);
  });
});

describe("zgody", () => {
  it("zdrowie i żywienie to osobne zgody z art. 9, marketing osobno", () => {
    expect(CONSENTS.map((c) => [c.purpose, c.article9])).toEqual([
      ["health_data", true],
      ["nutrition_data", true],
      ["marketing_email", false],
      ["ai_features", false],
    ]);
  });

  it("zgoda na funkcje AI widoczna w Ustawieniach dopiero po wyrażeniu (wyraża się ją w funkcji)", () => {
    expect(consentListed("ai_features", false)).toBe(false);
    expect(consentListed("ai_features", true)).toBe(true);
    expect(consentListed("health_data", false)).toBe(true);
  });

  it("wersja treści zgody wskazuje wersję Polityki prywatności", () => {
    expect(consentDocumentVersion("health_data")).toBe(`privacy_policy@${getLegalDocument("privacy_policy").version}`);
  });
});

describe("publiczna treść Dokumentu", () => {
  const sample = [
    "# Tytuł",
    "",
    "> **SZKIC DO PRZEGLĄDU.**",
    "> Druga linia notki.",
    "",
    "Wersja: szkic 0.1 z 2026-11-02 · Obowiązuje od: [DO UZUPEŁNIENIA: data]",
    "",
    "Wstęp.",
    "",
    "> ⚖️ Uwaga dla prawnika: pytanie.",
    "> ciąg dalszy.",
    "",
    "---",
    "",
    "## § 1. Zakres",
    "",
    "> Zwykły cytat zostaje.",
    "",
    "Treść.",
    "",
    "## 11. Wewnętrzne",
    "",
    "Nie publikujemy.",
  ].join("\r\n");

  it("bez tytułu, notki szkicu, linii wersji, uwag dla prawnika i części wewnętrznej", () => {
    expect(publicLegalMarkdown(sample, { publicUntil: "## 11." })).toBe(
      "Wstęp.\n\n---\n\n## § 1. Zakres\n\n> Zwykły cytat zostaje.\n\nTreść.\n",
    );
  });

  it.each(LEGAL_DOCUMENTS.map((d) => [d.id, d] as const))("%s: plik po obróbce nie ma treści wewnętrznych", (_id, doc) => {
    const body = publicLegalMarkdown(contents[doc.id], doc);
    expect(body).not.toMatch(/⚖️/);
    expect(body).not.toMatch(/SZKIC DO PRZEGLĄDU/);
    expect(body).not.toMatch(/^Wersja:/m);
    expect(body).not.toMatch(/^# /m);
    expect(legalToc(body).length).toBeGreaterThan(5);
  });

  it("Zastrzeżenia kończą się przed § 11 (teksty do UI i słownik są dla zespołu)", () => {
    const body = publicLegalMarkdown(contents.health_disclaimer, getLegalDocument("health_disclaimer"));
    expect(body).toContain("## 10. Osoby w wieku 16–17 lat");
    expect(body).not.toContain("Krótkie teksty do interfejsu");
    expect(body).not.toContain("Słownik zakazanych");
  });

  it("kotwice nagłówków bez polskich znaków i paragrafów", () => {
    expect(headingSlug("§ 1. Postanowienia ogólne")).toBe("1-postanowienia-ogolne");
    expect(headingSlug("Załącznik A. Wzór Uzasadnienia")).toBe("zalacznik-a-wzor-uzasadnienia");
    expect(legalToc("## **§ 2.** Definicje\n### pod\n## Żółw")).toEqual([
      { id: "2-definicje", text: "§ 2. Definicje" },
      { id: "zolw", text: "Żółw" },
    ]);
  });
});
