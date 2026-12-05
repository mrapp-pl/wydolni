import { readFileSync } from "node:fs";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { SeasonRaceList } from "./SeasonRaceList";

const race = { id: "a", name: "Bieg A", city: "Gdynia", date: "2027-01-01", distancesKm: [5, 10], sourceUrl: "https://example.org/a", checkedAt: "2026-11-30" };
const src = (rel: string) => readFileSync(join(__dirname, "../..", rel), "utf8");

describe("SeasonRaceList", () => {
  it("renders one linked card per race and an empty state otherwise", () => {
    const html = renderToStaticMarkup(<SeasonRaceList races={[race]} emptyText="Brak startów" />);
    expect(html).toContain('href="/starty/a"');
    expect(html).toContain("Bieg A");
    expect(renderToStaticMarkup(<SeasonRaceList races={[]} emptyText="Brak startów" />)).toContain("Brak startów");
  });

  it("all season pages and the glossary term page use the shared blocks (no hand-rolled copies)", () => {
    for (const f of ["components/race/SeasonRacesPage.tsx", "app/(public)/starty/noworoczne/page.tsx"]) {
      expect(src(f)).toContain("<SeasonRaceList");
      expect(src(f)).not.toContain("RaceIcsButton");
    }
    const term = src("app/(public)/slownik/[slug]/page.tsx");
    expect(term).toContain("<InShort>");
    expect(term).toContain("<NextStepCard");
  });
});
