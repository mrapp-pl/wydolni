import { describe, expect, it } from "vitest";
import { SLEEP_CONSISTENCY } from "../../../core/src/sleep-consistency";
import { pl } from "./pl";

// The thin-data copy must quote the same night threshold the core helper uses.
describe("sleep consistency copy", () => {
  const c = pl.goals.trends.sleepConsistency;
  it("names the minimum number of nights in the note and the empty state", () => {
    expect(c.note).toContain(String(SLEEP_CONSISTENCY.minNights));
    expect(c.empty).toContain(String(SLEEP_CONSISTENCY.minNights));
    expect(c.empty).toContain(String(SLEEP_CONSISTENCY.windowDays));
  });
});
