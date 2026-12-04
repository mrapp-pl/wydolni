import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { CALC_STATE_SPECS, type CalcStateId } from "@wydolni/core/calc-state";

// Kalkulatory z „Udostępnij wynik”: link musi zawierać każde pole stanu, a wejście z linku — je odtwarzać.
const WIRED: Record<string, CalcStateId> = { PbGapCalc: "pbGap", CourseCalc: "course", PersonalExponentCalc: "personalExponent", ResultCompareTool: "resultCompare", RaceMorningTool: "raceMorning", RaceWeekTool: "raceWeek", SpectatorTool: "spectator", NegativeSplitTool: "negativeSplit", CooperCalc: "cooper", GelsCalc: "gels" };

describe.each(Object.entries(WIRED))("%s — podpięcie linku", (file, id) => {
  const src = readFileSync(fileURLToPath(new URL(`./${file}.tsx`, import.meta.url)), "utf8");
  const fields = Object.keys(CALC_STATE_SPECS[id]);

  it("odtwarza stan z adresu i pokazuje przycisk udostępniania", () => {
    expect(src).toContain(`useLinkState("${id}"`);
    expect(src).toContain(`<ShareResult id="${id}"`);
  });

  it.each(fields)("pole %s jest zapisywane w linku i odczytywane z niego", (field) => {
    const share = src.slice(src.indexOf(`<ShareResult id="${id}"`)).split("/>")[0]!;
    expect(share).toMatch(new RegExp(`\\b${field}\\b`));
    expect(src).toMatch(new RegExp(`s\\.${field}\\b`));
  });
});
