import { describe, expect, it } from "vitest";
import { dayKindFromRuns, isHardSession, isLongSession, isLongOrHardSession, recoveryMealCheck } from "./recovery-meal";

const longRun = { startMin: 7 * 60, durationMin: 120 }; // ends 09:00
const meal = (atMin: number, carbsG: number | null, proteinG: number | null) => ({ atMin, carbsG, proteinG });

describe("isLongOrHardSession", () => {
  it("accepts long duration, long distance or hard effort", () => {
    expect(isLongOrHardSession({ startMin: 0, durationMin: 75 })).toBe(true);
    expect(isLongOrHardSession({ startMin: 0, durationMin: 60, distanceKm: 16 })).toBe(true);
    expect(isLongOrHardSession({ startMin: 0, durationMin: 40, rpe: 8 })).toBe(true);
  });
  it("rejects easy, short or empty sessions", () => {
    expect(isLongOrHardSession({ startMin: 0, durationMin: 45, distanceKm: 8, rpe: 4 })).toBe(false);
    expect(isLongOrHardSession({ startMin: 0, durationMin: 20, rpe: 9 })).toBe(false);
    expect(isLongOrHardSession({ startMin: 0, durationMin: 0 })).toBe(false);
  });
});

describe("dayKindFromRuns", () => {
  it("is null without runs", () => expect(dayKindFromRuns([])).toBeNull());
  it("long by duration", () => expect(dayKindFromRuns([{ startMin: 0, durationMin: 110 }])).toBe("long"));
  it("long by distance", () => expect(dayKindFromRuns([{ startMin: 0, durationMin: 60, distanceKm: 16 }])).toBe("long"));
  it("quality by RPE", () => expect(dayKindFromRuns([{ startMin: 0, durationMin: 45, distanceKm: 9, rpe: 8 }])).toBe("quality"));
  it("easy otherwise", () => expect(dayKindFromRuns([{ startMin: 0, durationMin: 40, distanceKm: 6, rpe: 4 }])).toBe("easy"));
  it("long wins over quality on the same day", () => {
    expect(dayKindFromRuns([{ startMin: 0, durationMin: 40, rpe: 9 }, { startMin: 600, durationMin: 90 }])).toBe("long");
  });
  it("splits the shared rule without changing it", () => {
    const s = { startMin: 0, durationMin: 40, rpe: 8 };
    expect(isHardSession(s)).toBe(true);
    expect(isLongSession(s)).toBe(false);
    expect(isLongOrHardSession(s)).toBe(true);
  });
});

describe("recoveryMealCheck", () => {
  const base = { bodyWeightKg: 70, sessions: [longRun] };

  it("returns null without meals in the window (never scolds)", () => {
    expect(recoveryMealCheck({ ...base, meals: [] })).toBeNull();
    expect(recoveryMealCheck({ ...base, meals: [meal(8 * 60, 50, 20), meal(14 * 60, 80, 30)] })).toBeNull();
  });

  it("returns null without body weight or without a long/hard session", () => {
    expect(recoveryMealCheck({ bodyWeightKg: null, sessions: [longRun], meals: [meal(9 * 60 + 30, 80, 30)] })).toBeNull();
    expect(recoveryMealCheck({ ...base, sessions: [{ startMin: 420, durationMin: 40, rpe: 3 }], meals: [meal(9 * 60 + 30, 80, 30)] })).toBeNull();
  });

  it("is ok when the guideline (1 g/kg carbs, 0.3 g/kg protein) is met", () => {
    const n = recoveryMealCheck({ ...base, meals: [meal(9 * 60 + 30, 75, 22)] });
    expect(n).toMatchObject({ status: "ok", hints: [], mealsInWindow: 1, sessionEndMin: 540 });
    expect(n?.carbs.targetG).toBe(70);
    expect(n?.protein.targetG).toBe(21);
  });

  it("suggests adding the low nutrient with the gap", () => {
    const n = recoveryMealCheck({ ...base, meals: [meal(9 * 60 + 30, 20, 25)] });
    expect(n).toMatchObject({ status: "low", hints: ["carbs"] });
    expect(n?.carbs.gapG).toBe(50);
    expect(n?.protein.status).toBe("ok");
  });

  it("sums several meals and counts only those within 4 h of the end", () => {
    const n = recoveryMealCheck({ ...base, meals: [meal(9 * 60 + 10, 30, 10), meal(11 * 60, 40, 12), meal(13 * 60 + 1, 200, 80)] });
    expect(n?.mealsInWindow).toBe(2);
    expect(n?.carbs.loggedG).toBe(70);
    expect(n?.status).toBe("ok");
  });

  it("treats a missing macro as unknown, not low", () => {
    const n = recoveryMealCheck({ ...base, meals: [meal(9 * 60 + 30, 80, null)] });
    expect(n?.protein).toMatchObject({ status: "unknown", loggedG: null });
    expect(n?.hints).toEqual([]);
  });

  it("with two sessions checks the latest one that has meals in its own window", () => {
    const evening = { startMin: 17 * 60, durationMin: 60, rpe: 8 }; // ends 18:00
    const n = recoveryMealCheck({ bodyWeightKg: 70, sessions: [evening, longRun], meals: [meal(9 * 60 + 30, 80, 25)] });
    expect(n?.sessionEndMin).toBe(540); // evening session has no meals after it
    const m = recoveryMealCheck({ bodyWeightKg: 70, sessions: [longRun, evening], meals: [meal(9 * 60 + 30, 80, 25), meal(18 * 60 + 20, 10, 5)] });
    expect(m?.sessionEndMin).toBe(1080);
    expect(m?.status).toBe("low");
  });

  it("cuts a session's window at the start of the next session", () => {
    const second = { startMin: 10 * 60, durationMin: 80 }; // starts 10:00, ends 11:20
    const n = recoveryMealCheck({ bodyWeightKg: 70, sessions: [longRun, second], meals: [meal(9 * 60 + 30, 80, 25)] });
    expect(n?.sessionEndMin).toBe(540);
    const none = recoveryMealCheck({ bodyWeightKg: 70, sessions: [longRun, second], meals: [meal(10 * 60 + 30, 80, 25)] });
    expect(none).toBeNull(); // 10:30 is during the second session, before its end
  });
});
