import { describe, expect, it } from "vitest";
import { exerciseByKey } from "./strength-catalog";
import { exerciseInstructions, INSTRUCTION_KEYS, instructionReviewList, type InstructionDraft } from "./strength-instructions";
import { READY_PLAN_IDS, readyPlan } from "./strength-ready-plans";

describe("exercise instructions", () => {
  it("has a text for every exercise of the ready plans, and none for an unknown key", () => {
    const used = READY_PLAN_IDS.flatMap((id) => readyPlan(id).sessions.flatMap((s) => s.rows.map((r) => r.catalogKey)));
    expect(used.filter((key) => !INSTRUCTION_KEYS.includes(key))).toEqual([]);
    expect(INSTRUCTION_KEYS.filter((key) => exerciseByKey(key) === null)).toEqual([]);
  });

  it("never returns a text nobody has checked", () => {
    const draft: InstructionDraft = { checked: false, start: "a", move: "b", mistakes: ["c", "d"] };
    expect(exerciseInstructions("plank", { plank: draft })).toBeNull();
    expect(exerciseInstructions("plank", { plank: { ...draft, checked: true } })).toEqual({ start: "a", move: "b", mistakes: ["c", "d"] });
    expect(exerciseInstructions("toString", {})).toBeNull();
  });

  it("keeps the review list in docs up to date", async () => {
    await expect(instructionReviewList()).toMatchFileSnapshot("../../../docs/strength-instructions-review.md");
  });
});
