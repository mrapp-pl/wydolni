import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { t } from "@wydolni/ui-tokens/i18n";
import { CALC_SUGGEST_URL, RACE_SUGGEST_URL } from "./feedback-links";
import { CITY_RECIPE_URL, HELP_PATHS, newCityFileUrl } from "./help-paths";

const dir = resolve(__dirname, "../../../../.github/ISSUE_TEMPLATE");

describe("HELP_PATHS", () => {
  it("liczba słowna w leadzie i opisie zgadza się z liczbą ścieżek, a wymóg konta GitHub jest w leadzie", () => {
    const words: Record<number, string[]> = { 3: ["trzech", "Trzy"], 4: ["czterech", "Cztery"], 6: ["sześciu", "Sześć"] };
    const [inLead, inDescription] = words[HELP_PATHS.length] ?? [];
    expect(inLead, "dopisz liczbę słowną dla tej liczby ścieżek").toBeDefined();
    expect(t("help.lead")).toContain(inLead);
    expect(t("help.description")).toContain(inDescription);
    expect(t("help.lead")).toContain("konto GitHub");
  });

  it("lists the calculator and race paths with the shared suggest URLs and no query data", () => {
    expect(HELP_PATHS.map((p) => p.id)).toEqual(["bug", "text", "idea", "calc", "race", "vote"]);
    expect(HELP_PATHS.find((p) => p.id === "calc")?.href).toBe(CALC_SUGGEST_URL);
    expect(HELP_PATHS.find((p) => p.id === "race")?.href).toBe(RACE_SUGGEST_URL);
    for (const id of ["calc", "race"]) {
      const url = new URL(HELP_PATHS.find((p) => p.id === id)!.href);
      expect([...url.searchParams.keys()]).toEqual(["template"]);
    }
  });

  it("prowadzą tylko do github.com/mrapp-pl/wydolni", () => {
    for (const p of HELP_PATHS) {
      const url = new URL(p.href);
      expect(url.origin).toBe("https://github.com");
      expect(url.pathname.startsWith("/mrapp-pl/wydolni/issues")).toBe(true);
    }
  });

  it("szablony istnieją, a użyte etykiety są nadawane przez szablony", () => {
    const known = new Set<string>();
    for (const f of ["blad.yml", "pomysl.yml", "start.yml", "kalkulator.yml"]) {
      const m = /^labels: \[(.*)\]/m.exec(readFileSync(resolve(dir, f), "utf8"));
      for (const l of (m?.[1] ?? "").split(",")) known.add(l.trim().replace(/"/g, ""));
    }
    for (const p of HELP_PATHS) {
      const tpl = new URL(p.href).searchParams.get("template");
      if (tpl) readFileSync(resolve(dir, tpl), "utf8");
      for (const l of p.labels) expect(known.has(l), `etykieta ${l}`).toBe(true);
      const q = new URL(p.href).searchParams.get("q");
      if (q) for (const m of q.matchAll(/label:([\w-]+)/g)) expect(known.has(m[1]!)).toBe(true);
    }
  });
});

describe("city wishlist links", () => {
  it("builds a GitHub new-file URL in this repository, with only a filename parameter", () => {
    const url = new URL(newCityFileUrl("bielsko-biala"));
    expect(url.origin + url.pathname).toBe("https://github.com/mrapp-pl/wydolni/new/main/content/miasta");
    expect([...url.searchParams.entries()]).toEqual([["filename", "bielsko-biala.json"]]);
    expect(CITY_RECIPE_URL.startsWith("https://github.com/mrapp-pl/wydolni/")).toBe(true);
  });
});
