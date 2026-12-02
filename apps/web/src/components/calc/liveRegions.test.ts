import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// Czytnik ekranu: komunikat kopiowania/udostępniania trafia do regionu status zamontowanego od początku
// (region wstawiony razem z tekstem bywa nieogłaszany), a bloki wyniku nie mają aria-live
// (tabele/karty byłyby czytane od nowa przy każdej zmianie pola). Wynik ogłasza jedno zdanie (LiveAnnounce).
const files = readdirSync(__dirname)
  .filter((name) => /\.tsx$/.test(name) && !/\.test\./.test(name))
  .map((name) => ({ name, text: readFileSync(join(__dirname, name), "utf8") }));

describe("regiony aria-live w kalkulatorach", () => {
  it("region status z komunikatem jest zawsze zamontowany (bez warunku `message ? <span role=status>`)", () => {
    const offenders = files.filter(({ text }) => /message\s*\?\s*\(?\s*<(span|p) role="status"/.test(text)).map(({ name }) => name);
    expect(offenders).toEqual([]);
  });

  it.each(["CouchChallengeTool", "GroupSessionTool", "ResolutionTool", "OutlineTool", "PaceGroupsTool", "StartCardTool"])(
    "%s: pusty region status od pierwszego renderu, komunikat znika sam (useTransientState)",
    (name) => {
      const text = files.find((f) => f.name === `${name}.tsx`)?.text ?? "";
      expect(text).toContain('const [message, setMessage] = useTransientState("")');
      expect(text).toContain('<span role="status" className="text-sm text-muted">{message}</span>');
    },
  );

  it("karta i tabela wyniku nie mają aria-live (ogłasza je LiveAnnounce)", () => {
    const offenders = files.filter(({ text }) => /aria-live="polite" className="pace-band/.test(text)).map(({ name }) => name);
    expect(offenders).toEqual([]);
  });
});
