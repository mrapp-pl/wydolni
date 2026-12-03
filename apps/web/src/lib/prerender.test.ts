import { describe, expect, it } from "vitest";
import { CATALOG } from "@wydolni/core/catalog";
import { GLOSSARY, glossarySlug } from "@wydolni/core/glossary";
import { PACE_TABLE_DISTANCES } from "@wydolni/core/pace-table";
import { RACE_TARGETS } from "@wydolni/core/race-targets";
import { CALCULATORS } from "@/components/calc/registry";
import { PRERENDERED, prerenderSubset } from "./prerender";

const ALL: Record<keyof typeof PRERENDERED, string[]> = {
  tempo: RACE_TARGETS.map((r) => r.slug),
  tabelaTempa: PACE_TABLE_DISTANCES.map((d) => d.slug),
  slownik: GLOSSARY.map((g) => glossarySlug(g.term)),
  katalog: CATALOG.map((u) => u.code.toLowerCase()),
  kalkulatory: CALCULATORS.map((c) => c.slug),
};

describe("prerendered subsets of programmatic pages", () => {
  it.each(Object.keys(PRERENDERED) as (keyof typeof PRERENDERED)[])("%s: every curated address exists, no duplicates", (name) => {
    const curated = PRERENDERED[name];
    expect(curated.filter((slug) => !ALL[name].includes(slug))).toEqual([]);
    expect(new Set(curated).size).toBe(curated.length);
    expect(prerenderSubset(ALL[name], curated)).toHaveLength(curated.length);
  });

  it("keeps the order of the full list and drops unknown addresses", () => {
    expect(prerenderSubset(["a", "b", "c"], ["c", "x", "a"])).toEqual(["a", "c"]);
  });
});
