import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ResultTable } from "./results";

const columns = [{ label: "A" }, { label: "B", numeric: true }];
const rows = [["1", "2"]];

describe("ResultTable", () => {
  it("bez podpisu i bez nazwy nie tworzy regionu", () => {
    expect(renderToStaticMarkup(<ResultTable columns={columns} rows={rows} />)).not.toContain('role="region"');
  });

  it("z podpisem tworzy fokusowalny region o jego nazwie", () => {
    const html = renderToStaticMarkup(<ResultTable columns={columns} rows={rows} caption="Podpis" />);
    expect(html).toContain('role="region"');
    expect(html).toContain('tabindex="0"');
    expect(html).toContain('aria-label="Podpis"');
  });

  it("z samą nazwą (label) tworzy fokusowalny region bez widocznego podpisu", () => {
    const html = renderToStaticMarkup(<ResultTable columns={columns} rows={rows} label="Przykładowe tempa" />);
    expect(html).toContain('tabindex="0"');
    expect(html).toContain('aria-label="Przykładowe tempa"');
    expect(html).toContain('<caption class="sr-only">Przykładowe tempa</caption>');
  });

  it("nagłówki kolumn nigdy nie są puste (czytnik ekranu musi je odczytać)", () => {
    const html = renderToStaticMarkup(<ResultTable columns={[{ label: "" }, { label: "B" }]} rows={rows} />);
    expect(html).not.toMatch(/<th[^>]*><\/th>/);
  });
});

describe("ResultTable w kalkulatorach", () => {
  it("każde użycie ma caption lub label (fokusowalny region przewijania, WCAG 2.1.1)", () => {
    const dir = path.dirname(fileURLToPath(import.meta.url));
    const missing: string[] = [];
    for (const file of fs.readdirSync(dir).filter((f) => f.endsWith(".tsx") && !f.includes(".test.") && f !== "results.tsx")) {
      const src = fs.readFileSync(path.join(dir, file), "utf8");
      for (const m of src.matchAll(/<ResultTable\b([\s\S]*?)(?:\n\s*\/>|\/>)/g)) {
        if (!/\b(caption|label)=/.test(m[1])) missing.push(file);
      }
    }
    expect(missing).toEqual([]);
  });
});
