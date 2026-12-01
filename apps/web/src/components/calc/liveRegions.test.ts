import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// Czytnik ekranu: brak pustych regionów status w kalkulatorach i brak aria-live na całych blokach wyniku
// (tabele/karty byłyby czytane od nowa przy każdej zmianie pola). Wynik ogłasza jedno zdanie (LiveAnnounce).
const files = readdirSync(__dirname)
  .filter((name) => /\.tsx$/.test(name) && !/\.test\./.test(name))
  .map((name) => ({ name, text: readFileSync(join(__dirname, name), "utf8") }));

describe("regiony aria-live w kalkulatorach", () => {
  it("region status z komunikatem jest renderowany dopiero z tekstem", () => {
    const offenders = files
      .filter(({ text }) => /(?<!message \?\s*\(?\s*)<(span|p) role="status"[^>]*>\s*\{message\}/.test(text))
      .map(({ name }) => name);
    expect(offenders).toEqual([]);
  });

  it("karta i tabela wyniku nie mają aria-live (ogłasza je LiveAnnounce)", () => {
    const offenders = files.filter(({ text }) => /aria-live="polite" className="pace-band/.test(text)).map(({ name }) => name);
    expect(offenders).toEqual([]);
  });
});
