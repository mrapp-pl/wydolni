import { describe, expect, it } from "vitest";
import { dayStatusItems } from "./day-status";

const base = { logged: false, completeness: "empty", training: null, weightKg: null, sleepLogged: false } as const;
const states = (items: ReturnType<typeof dayStatusItems>) => items.map((i) => `${i.key}:${i.state}`);

describe("dayStatusItems", () => {
  it("an empty day is four outlines", () => {
    const items = dayStatusItems(base, true);
    expect(states(items)).toEqual(["food:empty", "training:empty", "weight:empty", "sleep:empty"]);
    expect(items.every((i) => i.mark === "○")).toBe(true);
  });
  it("food: partial day is partly, likely complete is done", () => {
    expect(dayStatusItems({ ...base, logged: true, completeness: "partial" }, false)[0]).toMatchObject({ state: "partly", mark: "◐" });
    expect(dayStatusItems({ ...base, logged: true, completeness: "likely" }, false)[0]).toMatchObject({ state: "done", mark: "●" });
  });
  it("training: done, planned (partly), missed and no plan (empty)", () => {
    const tr = (training: "done" | "planned" | "missed" | null) => dayStatusItems({ ...base, training }, false)[1]!.state;
    expect([tr("done"), tr("planned"), tr("missed"), tr(null)]).toEqual(["done", "partly", "empty", "empty"]);
  });
  it("weight and sleep come only with health consent", () => {
    expect(states(dayStatusItems({ ...base, weightKg: 70, sleepLogged: true }, true)).slice(2)).toEqual(["weight:done", "sleep:done"]);
    expect(dayStatusItems({ ...base, weightKg: 70, sleepLogged: true }, false)).toHaveLength(2);
  });
});
