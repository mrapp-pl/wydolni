import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PACE_TABLE_DISTANCES } from "@wydolni/core/pace-table";
import { RACE_TARGETS } from "@wydolni/core/race-targets";
import { CITY_PAGES } from "@wydolni/core/city-pages";
import { CityPagesLinks, PaceTablesLinks, RelatedPages, TempoTargetsLinks } from "./CalcIndex";

describe("linkowanie /tempo/*", () => {
  it("lista kalkulatorów linkuje do każdego celu z RACE_TARGETS i do hubu", () => {
    const html = renderToStaticMarkup(<TempoTargetsLinks />);
    for (const r of RACE_TARGETS) expect(html).toContain(`href="/tempo/${r.slug}"`);
    expect(html).toContain('href="/tempo"');
  });

  it("strona kalkulatora linkuje do hubu tempa, tabliczki, katalogu i bloga", () => {
    const html = renderToStaticMarkup(<RelatedPages />);
    for (const h of ["/tempo", "/narzedzia/tabliczka-tempa", "/katalog", "/blog", "/plan-na-cel", "/narzedzia/marszobieg"]) expect(html).toContain(`href="${h}"`);
  });

  it("sekcja „Tabele tempa” linkuje do każdej z 7 stron tabel opisowym tekstem", () => {
    const html = renderToStaticMarkup(<PaceTablesLinks />);
    expect(PACE_TABLE_DISTANCES).toHaveLength(10);
    for (const d of PACE_TABLE_DISTANCES) expect(html).toContain(`href="/tabela-tempa/${d.slug}"`);
    expect(html).not.toMatch(/kliknij/i);
  });
});

describe("CityPagesLinks (#1176)", () => {
  it("linkuje każdą stronę miasta z /bieganie/<miasto>", () => {
    const html = renderToStaticMarkup(<CityPagesLinks />);
    for (const c of CITY_PAGES) expect(html).toContain(`href="/bieganie/${c.slug}"`);
  });
});
