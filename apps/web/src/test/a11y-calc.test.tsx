import { readdirSync } from "node:fs";
import { join } from "node:path";
import { createElement, type ComponentType } from "react";
import { describe, expect, it, vi } from "vitest";
import { seriousViolations } from "./axe";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push() {}, replace() {}, refresh() {} }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/",
}));

// Każdy kalkulator i narzędzie bez wymaganych propsów (src/components/calc/*Calc|Tool|Browser.tsx) przechodzi kontrolę axe.
// Nowy komponent trafia tu automatycznie; te z wymaganymi propsami (np. PanelCalc) pomijamy.
const DIR = join(process.cwd(), "src/components/calc");
const FILES = readdirSync(DIR)
  .filter((f) => /^[A-Z]\w+(Calc|Tool|Browser)\.tsx$/.test(f))
  .map((f) => f.replace(".tsx", ""))
  .filter((name) => name !== "PanelCalc");

describe("dostępność kalkulatorów (axe-core): 0 naruszeń serious/critical", () => {
  it("znajduje kalkulatory do sprawdzenia", () => {
    expect(FILES.length).toBeGreaterThan(20);
  });

  it.each(FILES)("%s", async (name) => {
    const mod = (await import(`@/components/calc/${name}.tsx`)) as Record<string, unknown>;
    const Component = mod[name] as ComponentType | undefined;
    expect(Component, `${name} powinien eksportować komponent o tej samej nazwie`).toBeTypeOf("function");
    expect(await seriousViolations(createElement(Component as ComponentType))).toEqual([]);
  });
});
