import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { t } from "@wydolni/ui-tokens/i18n";

// Na telefonie nie przeciąga się plików; żargon FIT/GPX/TCX ma wyjaśnienie (#800).
describe("import z pliku — teksty na dotyku", () => {
  it("nie każe przeciągać i wyjaśnia, skąd wziąć plik", () => {
    expect(t("journal.import.drop")).not.toMatch(/przeci/i);
    expect(t("journal.import.drop")).toMatch(/ZIP/);
    expect(t("journal.import.hint")).toMatch(/aplikacji zegarka/);
  });

  it("przy pustym dzienniku import jest po „Dodaj trening” (po pustym stanie)", () => {
    const src = readFileSync(join(__dirname, "JournalScreen.tsx"), "utf8");
    expect(src.indexOf("<EmptyState")).toBeGreaterThan(-1);
    expect(src.indexOf("<EmptyState")).toBeLessThan(src.indexOf("<ImportCard"));
  });

  it("długi opis skąd wziąć plik jest zwinięty pod jednym nagłówkiem (#1207)", () => {
    const src = readFileSync(join(__dirname, "ImportCard.tsx"), "utf8");
    const at = src.indexOf('t("journal.import.helpSummary")');
    expect(at).toBeGreaterThan(-1);
    expect(src.indexOf('t("journal.import.hint")')).toBeGreaterThan(at);
    expect(t("journal.import.helpSummary")).toBe("Skąd wziąć plik?");
  });

  it("mówi krótko, skąd wziąć archiwum Stravy i Garmina", () => {
    expect(t("journal.import.hintStrava")).toContain("Ustawienia → Moje konto → Pobierz lub usuń konto → Poproś o archiwum");
    expect(t("journal.import.hintGarmin")).toContain("Export Your Data");
    expect(t("journal.import.errors.ZIP_TOO_LARGE")).toMatch(/folderu activities/);
  });

  it("pierwszy import do pustego dziennika nie gubi podsumowania (ta sama karta w obu gałęziach)", () => {
    const src = readFileSync(join(__dirname, "JournalScreen.tsx"), "utf8");
    expect(src.match(/<ImportCard key="import"/g)).toHaveLength(2);
  });
});
