import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { RACE_TARGETS, raceTargetPlan } from "@wydolni/core/race-targets";
import { RaceTargetPrintSheet } from "./RaceTargetPrintSheet";

describe("RaceTargetPrintSheet", () => {
  const plan = raceTargetPlan(RACE_TARGETS[0]!);
  const html = renderToStaticMarkup(<RaceTargetPrintSheet title="Cel" stepKm={plan.target.stepKm} averagePace={plan.averagePace} even={plan.even} negative={plan.negative} />);

  it("jest arkuszem do druku z dwiema tabelami i wszystkimi wierszami", () => {
    expect(html).toContain("print-sheet");
    expect((html.match(/<tbody>/g) ?? []).length).toBe(2);
    expect((html.match(/<td /g) ?? []).length).toBe((plan.even.length + plan.negative.length) * 2);
  });
  it("podaje średnie tempo i stopkę z adresem", () => {
    expect(html).toContain(plan.averagePace);
    expect(html).toContain("wydolni.pl");
  });
});
