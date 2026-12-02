import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { paceTableBySlug, paceTableRows } from "@wydolni/core/pace-table";
import { PaceFinder } from "./PaceFinder";
import { paceRowId } from "./pace-row-id";

const labels = { label: "Znajdź tempo", placeholder: "np. 5:30", button: "Pokaż", error: "Błąd", outOfRange: "Poza tabelą", summary: "{pace} → {time}" };

describe("PaceFinder (#36)", () => {
  const rows = paceTableRows(paceTableBySlug("10-km")!).map((r) => ({ paceSecPerKm: r.paceSecPerKm, pace: r.pace, time: r.time }));

  it("renderuje pole z etykietą i przycisk oraz pusty region status od pierwszego renderu", () => {
    const html = renderToStaticMarkup(<PaceFinder rows={rows} labels={labels} />);
    expect(html).toContain("Znajdź tempo");
    expect(html).toContain("<button");
    expect(html).toMatch(/<p role="status"[^>]*><\/p>/);
  });

  it("id wiersza jest stabilne i jednoznaczne", () => {
    expect(paceRowId(330)).toBe("pace-row-330");
    expect(new Set(rows.map((r) => paceRowId(r.paceSecPerKm))).size).toBe(rows.length);
  });
});
