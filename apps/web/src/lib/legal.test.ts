import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LEGAL_DOCUMENTS } from "@wydolni/core/legal-documents";
import { legalGateBlockers, loadLegalDocument, readLegalContent } from "./legal";

afterEach(() => vi.unstubAllEnvs());

describe("loadLegalDocument", () => {
  it.each(LEGAL_DOCUMENTS.map((doc) => [doc.id] as const))("%s: treść zgadza się z rejestrem i jest bezpiecznym HTML", (id) => {
    const loaded = loadLegalDocument(id);
    expect(loaded.html.length).toBeGreaterThan(100);
    expect(loaded.html).not.toMatch(/<img|<script|javascript:/i);
    expect(loaded.toc.length).toBeGreaterThan(0);
  });

  it.each(LEGAL_DOCUMENTS.map((doc) => [doc.id] as const))("%s: każda przewijana tabela ma unikalną nazwę regionu (a11y)", (id) => {
    const labels = [...loadLegalDocument(id).html.matchAll(/<div class="legal-table"([^>]*)>/g)].map((m) => /aria-label="([^"]+)"/.exec(m[1]!)?.[1]);
    expect(labels.every((label) => typeof label === "string" && label.length > 0)).toBe(true);
    expect(new Set(labels).size).toBe(labels.length);
  });

  it("rzuca czytelnym błędem, gdy brakuje pliku Dokumentu", () => {
    const dir = mkdtempSync(join(tmpdir(), "legal-"));
    try {
      vi.stubEnv("WYDOLNI_LEGAL_DIR", dir);
      const doc = LEGAL_DOCUMENTS[0]!;
      expect(readLegalContent(doc)).toBeNull();
      expect(() => loadLegalDocument(doc.id)).toThrow(/Brak pliku Dokumentu/);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe("legalGateBlockers", () => {
  it("jest fail-closed: bez flagi LEGAL_DOCS_FINAL rejestracja pozostaje zablokowana", () => {
    vi.stubEnv("LEGAL_DOCS_FINAL", "");
    expect(legalGateBlockers().length).toBeGreaterThan(0);
  });
});
