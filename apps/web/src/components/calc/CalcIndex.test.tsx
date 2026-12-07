import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { DISTANCE_IN_TIME_MINUTES, PACE_TABLE_DISTANCES, distanceInTimeSlug } from "@wydolni/core/pace-table";
import { RACE_TARGETS } from "@wydolni/core/race-targets";
import { readCityPages } from "@/lib/city-catalog-files";
import { CalcIndex, CityPagesLinks, PaceTablesLinks, QUICK_START, QuickStartCards, RelatedPages, TempoTargetsLinks } from "./CalcIndex";
import { CALC_CATEGORIES, CALC_CATEGORY } from "./categories";
import { CALCULATORS } from "./registry";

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

  it("powiązane strony: 3 wiersze od razu, reszta w jednym rozwinięciu z grupami", () => {
    const html = renderToStaticMarkup(<RelatedPages />);
    const [visible] = html.split("<details");
    expect((visible.match(/<a /g) ?? []).length).toBe(3);
    expect(html.match(/<details/g)?.length).toBe(1);
  });

  it("powiązane strony: poradniki „Zobacz też” trafiają do tego samego rozwinięcia, nic nie znika z HTML", () => {
    const guides = [{ href: "/poradniki/wzor-riegela", label: "Wzór Riegela" }];
    const html = renderToStaticMarkup(<RelatedPages extra={[{ href: "/x", label: "X" }]} guides={guides} />);
    const [visible, rest] = html.split("<details");
    expect(visible).toContain('href="/x"');
    expect(visible).not.toContain("/poradniki/wzor-riegela");
    expect(rest).toContain('href="/poradniki/wzor-riegela"');
    for (const h of ["/tempo", "/plan-na-cel", "/poradniki/jak-zaczac-biegac", "/narzedzia/tabliczka-tempa"]) expect(html).toContain(`href="${h}"`);
    expect(html.match(/<details/g)?.length).toBe(1);
  });

  it("powiązane strony: lista wszystkich kalkulatorów jest w tym samym jedynym rozwinięciu", () => {
    const html = renderToStaticMarkup(<RelatedPages allCalcs={<span>wszystkie</span>} allCalcsCount={80} />);
    expect(html.match(/<details/g)?.length).toBe(1);
    expect(html.split("<details")[1]).toContain("wszystkie");
    expect(html).toMatch(/\(\d{2,}\)/);
  });

  it("sekcja „Tabele tempa” linkuje do każdej strony tabel opisowym tekstem", () => {
    const html = renderToStaticMarkup(<PaceTablesLinks />);
    expect(PACE_TABLE_DISTANCES.length).toBeGreaterThanOrEqual(15);
    for (const d of PACE_TABLE_DISTANCES) expect(html).toContain(`href="/tabela-tempa/${d.slug}"`);
    expect(html).not.toMatch(/kliknij/i);
  });

  it("pokazuje 6 pigułek od razu, resztę pod rozwinięciem (wszystkie linki zostają w HTML)", () => {
    const html = renderToStaticMarkup(<PaceTablesLinks />);
    const [visible] = html.split("<details");
    expect((visible.match(/<a /g) ?? []).length).toBe(6);
    expect(html.match(/<details/g)?.length).toBe(1);
    expect(html).toContain(`Pokaż wszystkie (${PACE_TABLE_DISTANCES.length})`);
  });
});

describe("PaceTablesLinks collapsed", () => {
  it("shows no chips up front, but keeps every link in one disclosure", () => {
    const html = renderToStaticMarkup(<PaceTablesLinks collapsed />);
    const [visible] = html.split("<details");
    expect((visible.match(/<a /g) ?? []).length).toBe(0);
    expect(html.match(/<details/g)?.length).toBe(1);
    for (const d of PACE_TABLE_DISTANCES) expect(html).toContain(`href="/tabela-tempa/${d.slug}"`);
  });
});

describe("CityPagesLinks (#1176)", () => {
  it("linkuje każdą stronę miasta z /bieganie/<miasto>", () => {
    const html = renderToStaticMarkup(<CityPagesLinks />);
    expect(readCityPages().length).toBeGreaterThanOrEqual(20);
    for (const c of readCityPages()) expect(html).toContain(`href="/bieganie/${c.slug}"`);
  });
});

describe("QuickStartCards (#34)", () => {
  const existing = new Set<string>([
    ...RACE_TARGETS.map((r) => `/tempo/${r.slug}`),
    ...PACE_TABLE_DISTANCES.map((d) => `/tabela-tempa/${d.slug}`),
    ...DISTANCE_IN_TIME_MINUTES.map((m) => `/tabela-tempa/${distanceInTimeSlug(m)}`),
    ...CALCULATORS.map((c) => `/kalkulatory/${c.slug}`),
  ]);

  it("każda karta prowadzi do istniejącej strony", () => {
    expect(QUICK_START.length).toBeGreaterThanOrEqual(4);
    for (const q of QUICK_START) expect(existing.has(q.href), q.href).toBe(true);
  });

  it("renderuje nagłówek h2 i jeden link na kartę", () => {
    const html = renderToStaticMarkup(<QuickStartCards />);
    expect(html).toContain("<h2");
    for (const q of QUICK_START) expect(html).toContain(`href="${q.href}"`);
    expect(html).not.toMatch(/<h1/);
  });
});

describe("CalcIndex collapsible groups", () => {
  it("renders groups as disclosures with counts, keeps every calculator link and puts beforeList first", () => {
    const html = renderToStaticMarkup(<CalcIndex basePath="/kalkulatory" collapsible beforeList={<p>QUICK-START-MARK</p>} />);
    expect(html).toContain("<details");
    expect(html.match(/<details open/g)).toHaveLength(1);
    for (const c of CALCULATORS) expect(html).toContain(`href="/kalkulatory/${c.slug}"`);
    expect(html).toContain(`(${CALCULATORS.filter((c) => c.group === "training").length})`);
    expect(html.indexOf("QUICK-START-MARK")).toBeGreaterThan(html.indexOf('type="search"'));
    expect(html.indexOf("QUICK-START-MARK")).toBeLessThan(html.indexOf("<details"));
  });

  it("groups by task category: all links once, first category open, none empty", () => {
    const html = renderToStaticMarkup(<CalcIndex basePath="/kalkulatory" collapsible byCategory />);
    expect(html.match(/<details open/g)).toHaveLength(1);
    for (const c of CALCULATORS) expect(html.split(`href="/kalkulatory/${c.slug}"`)).toHaveLength(2);
    for (const cat of CALC_CATEGORIES) expect(CALCULATORS.some((c) => CALC_CATEGORY[c.id] === cat)).toBe(true);
    expect(html).toContain("Przeliczniki");
  });

  it("keeps the plain, expanded list by default (panel)", () => {
    expect(renderToStaticMarkup(<CalcIndex basePath="/app/kalkulatory" />)).not.toContain("<details");
  });
});
