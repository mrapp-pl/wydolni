import { describe, expect, it } from "vitest";
import { directionOf, GOAL_KIND_DB, goalKindOf } from "./goals";
import { habitKindOf } from "./habits";

describe("habitKindOf", () => {
  it("zna rodzaje wbudowane", () => {
    expect(habitKindOf({ kind: "steps" })).toBe("steps");
    expect(habitKindOf({ kind: "water" })).toBe("water");
    expect(habitKindOf({ kind: "stretching" })).toBe("stretching");
  });

  it("nieznany rodzaj z bazy to własny nawyk", () => {
    expect(habitKindOf({ kind: "custom" })).toBe("custom");
    expect(habitKindOf({ kind: "coś-nowego" })).toBe("custom");
    expect(habitKindOf({ kind: "" })).toBe("custom");
  });
});

describe("directionOf", () => {
  it("przepuszcza trzy kierunki wagi", () => {
    expect(directionOf({ direction: "lose" })).toBe("lose");
    expect(directionOf({ direction: "gain" })).toBe("gain");
    expect(directionOf({ direction: "maintain" })).toBe("maintain");
  });

  it("brak albo obca wartość to null", () => {
    expect(directionOf({ direction: null })).toBeNull();
    expect(directionOf({ direction: "up" })).toBeNull();
  });
});

describe("goalKindOf", () => {
  it("odwraca mapowanie GOAL_KIND_DB dla każdego rodzaju", () => {
    for (const [kind, db] of Object.entries(GOAL_KIND_DB)) {
      expect(goalKindOf({ kind: db })).toBe(kind);
    }
  });

  it("nieznany rodzaj z bazy to null", () => {
    expect(goalKindOf({ kind: "calories" })).toBeNull();
  });
});
