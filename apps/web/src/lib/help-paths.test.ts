import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { t } from "@wydolni/ui-tokens/i18n";
import { HELP_PATHS } from "./help-paths";

const dir = resolve(__dirname, "../../../../.github/ISSUE_TEMPLATE");

describe("HELP_PATHS", () => {
  it("liczba słowna w leadzie i opisie zgadza się z liczbą ścieżek, a wymóg konta GitHub jest w leadzie", () => {
    const words: Record<number, string[]> = { 3: ["trzech", "Trzy"], 4: ["czterech", "Cztery"] };
    const [inLead, inDescription] = words[HELP_PATHS.length] ?? [];
    expect(inLead, "dopisz liczbę słowną dla tej liczby ścieżek").toBeDefined();
    expect(t("help.lead")).toContain(inLead);
    expect(t("help.description")).toContain(inDescription);
    expect(t("help.lead")).toContain("konto GitHub");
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
    for (const f of ["blad.yml", "pomysl.yml"]) {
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
