import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PACE_TABLE_DISTANCES, paceTableRows } from "@wydolni/core/pace-table";
import { PaceTablePrintSheet } from "./PaceTablePrintSheet";

describe("PaceTablePrintSheet", () => {
  const def = PACE_TABLE_DISTANCES[0]!;
  const rows = paceTableRows(def);
  const html = renderToStaticMarkup(<PaceTablePrintSheet title="Tabela" rows={rows} />);

  it("jest arkuszem do druku i zawiera każde tempo dokładnie raz", () => {
    expect(html).toContain("print-sheet");
    expect((html.match(/<tbody>/g) ?? []).length).toBe(2);
    expect((html.match(/<tr>/g) ?? []).length).toBe(rows.length + 2);
    for (const r of rows) expect(html).toContain(`>${r.pace}</td>`);
  });
  it("prints speeds with a decimal comma, never a dot", () => {
    for (const r of rows) expect(html).toContain(`>${r.speedKmh.toFixed(1).replace(".", ",")}</td>`);
    expect(html).not.toMatch(/>\d+\.\d<\/td>/);
  });
  it("ma stopkę z adresem strony", () => {
    expect(html).toContain("wydolni.pl");
  });
});
