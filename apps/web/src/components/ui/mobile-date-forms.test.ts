import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { parseRaceDate } from "@wydolni/core/race-week";

const mobile = (rel: string) => readFileSync(join(__dirname, "../../../../mobile/src", rel), "utf8");

describe("mobile race and manual-workout date input", () => {
  it.each([
    ["18.04.2027", "2027-04-18"],
    ["18/04/2027", "2027-04-18"],
    ["2027-04-18", "2027-04-18"],
  ])("%s is normalised to %s", (input, iso) => {
    expect(parseRaceDate(input)).toBe(iso);
  });

  it("rejects a non-existent date", () => {
    expect(parseRaceDate("31.02.2027")).toBeNull();
  });

  it.each(["app/(tabs)/starty.tsx", "components/journal/ManualForm.tsx"])("%s parses the date with parseRaceDate", (file) => {
    expect(mobile(file)).toContain("parseRaceDate(");
  });

  it("the race form saves the normalised date, not the raw text", () => {
    expect(mobile("app/(tabs)/starty.tsx")).toContain("raceDate,");
    expect(mobile("app/(tabs)/starty.tsx")).not.toContain("raceDate: date,");
  });
});
