import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement, type ComponentType } from "react";
import { describe, expect, it, vi } from "vitest";
import { seriousViolations } from "./axe";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push() {}, replace() {}, refresh() {} }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/",
}));

// Każdy kalkulator i narzędzie bez wymaganych propsów (src/components/calc/*Calc|Tool|Browser|Timer.tsx) przechodzi kontrolę axe.
// Nowy komponent trafia tu automatycznie; te z wymaganymi propsami (np. PanelCalc) pomijamy.
const DIR = join(process.cwd(), "src/components/calc");
const FILES = readdirSync(DIR)
  .filter((f) => /^[A-Z]\w+(Calc|Tool|Browser|Timer)\.tsx$/.test(f))
  .map((f) => f.replace(".tsx", ""))
  .filter((name) => name !== "PanelCalc");

describe("dostępność kalkulatorów (axe-core): 0 naruszeń serious/critical", () => {
  it("znajduje kalkulatory do sprawdzenia", () => {
    expect(FILES.length).toBeGreaterThan(20);
  });

  // Każdy komponent narzędzia ze stron /narzedzia/* (poza zapasowymi ramkami ładowania) musi być na liście powyżej.
  it("obejmuje wszystkie komponenty narzędzi ze stron /narzedzia/*", () => {
    const root = join(process.cwd(), "src/app/(public)/narzedzia");
    const used = new Set<string>();
    for (const dir of readdirSync(root, { withFileTypes: true }).filter((d) => d.isDirectory())) {
      const src = readFileSync(join(root, dir.name, "page.tsx"), "utf8");
      for (const m of src.matchAll(/import \{([^}]+)\} from "@\/components\/calc\/(\w+)"/g)) {
        if (/^(Tool|Calc|Timer)/.test(m[2]) || !/(Calc|Tool|Browser|Timer)$/.test(m[2])) continue;
        used.add(m[2]);
      }
    }
    const covered = new Set(FILES);
    expect([...used].filter((name) => !covered.has(name))).toEqual([]);
    expect(used.size).toBeGreaterThanOrEqual(12);
  });

  it.each(FILES)("%s", async (name) => {
    const mod = (await import(`@/components/calc/${name}.tsx`)) as Record<string, unknown>;
    const Component = mod[name] as ComponentType | undefined;
    expect(Component, `${name} powinien eksportować komponent o tej samej nazwie`).toBeTypeOf("function");
    expect(await seriousViolations(createElement(Component as ComponentType))).toEqual([]);
  });
});
