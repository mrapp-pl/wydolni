import { describe, expect, it } from "vitest";
import { hasKnownStartTime } from "./activity-model";
import { mealTimeline } from "./meal-timeline";
import { recoveryWindows } from "./recovery-meal";
import { lastMealBefore, preSessionCarbs, trainingTimeline } from "./training-meals";

const DAY = "2026-12-08"; // winter: Warsaw = UTC+1
const at = (time: string, day = DAY, offset = "+01:00") => new Date(`${day}T${time}:00${offset}`).toISOString();
const meal = (eaten_at: string | null, carbs_g: number | null = 40, meal_type = "lunch", kcal: number | null = 300) => ({ eaten_at, carbs_g, meal_type, kcal, protein_g: 10, fat_g: 5 });
const intervals = (startIso = at("16:30")) => ({ startIso, startMin: 990, durationMin: 60, rpe: 8 });

describe("recoveryWindows", () => {
  it("opens when the session ends and closes 4 h later", () => {
    expect(recoveryWindows([{ startMin: 480, durationMin: 90 }])).toMatchObject([{ startMin: 480, sessionEndMin: 570, windowEndMin: 810, shownEndMin: 810 }]);
  });
  it("is empty without a long or hard session", () => {
    expect(recoveryWindows([{ startMin: 480, durationMin: 40, rpe: 3 }])).toEqual([]);
    expect(recoveryWindows([])).toEqual([]);
  });
  it("is cut at 24:00 for the timeline when the session ends after 20:00", () => {
    expect(recoveryWindows([{ startMin: 19 * 60, durationMin: 90 }])[0]).toMatchObject({ sessionEndMin: 1230, windowEndMin: 1470, shownEndMin: 1440 });
  });
  it("shows no window on this day when the session ends after midnight", () => {
    expect(recoveryWindows([{ startMin: 23 * 60, durationMin: 90 }])[0]!.shownEndMin).toBeNull();
  });
  it("closes at the start of the next session, also an easy one", () => {
    expect(recoveryWindows([{ startMin: 480, durationMin: 90 }, { startMin: 700, durationMin: 30, rpe: 2 }])).toMatchObject([{ windowEndMin: 700 }]);
  });
});

describe("recoveryWindows: overlapping sessions are one block", () => {
  const manual = { startMin: 480, durationMin: 90 }; // 8:00-9:30
  const both = (...s: Parameters<typeof recoveryWindows>[0]) => [recoveryWindows(s), recoveryWindows([...s].reverse())];

  it("overlap: a manual entry and the watch file of the same run", () => {
    for (const w of both(manual, { startMin: 485, durationMin: 88 })) {
      expect(w).toEqual([{ session: manual, parts: [{ session: manual, startMin: 480, endMin: 573 }], startMin: 480, sessionEndMin: 573, windowEndMin: 813, shownEndMin: 813 }]);
    }
  });
  it("identical start: one window after the later end, so starts stay unique", () => {
    for (const w of both(manual, { startMin: 480, durationMin: 95 })) expect(w).toMatchObject([{ startMin: 480, sessionEndMin: 575, shownEndMin: 815 }]);
  });
  it("one session inside another, long or easy", () => {
    for (const inner of [{ startMin: 500, durationMin: 30, rpe: 2 }, { startMin: 500, durationMin: 40, rpe: 9 }]) {
      for (const w of both(manual, inner)) expect(w).toEqual([{ session: manual, parts: [{ session: manual, startMin: 480, endMin: 570 }], startMin: 480, sessionEndMin: 570, windowEndMin: 810, shownEndMin: 810 }]);
    }
  });
  it("an easy session that outlasts the long one moves the window after its end", () => {
    expect(recoveryWindows([manual, { startMin: 560, durationMin: 30, rpe: 2 }])).toMatchObject([{ session: manual, sessionEndMin: 590, windowEndMin: 830 }]);
  });
  it("sessions back to back are one block, with a break they are two", () => {
    expect(recoveryWindows([manual, { startMin: 570, durationMin: 80 }])).toMatchObject([{ startMin: 480, sessionEndMin: 650 }]);
    expect(recoveryWindows([manual, { startMin: 571, durationMin: 80 }])).toMatchObject([{ sessionEndMin: 570, windowEndMin: 571 }, { startMin: 571, sessionEndMin: 651 }]);
  });
  it("a run and the weights right after it are two parts of one block, each with its own time", () => {
    const run = { sport: "run", startMin: 480, durationMin: 90 };
    const weights = { sport: "strength", startMin: 570, durationMin: 45 };
    for (const [w] of both(run, weights)) {
      expect(w).toMatchObject({ session: run, startMin: 480, sessionEndMin: 615 });
      expect(w!.parts).toEqual([{ session: run, startMin: 480, endMin: 570 }, { session: weights, startMin: 570, endMin: 615 }]);
    }
    // whole-minute starts: weights saved at 9:30 while the run ended at 9:30:40
    expect(recoveryWindows([{ ...run, durationMin: 90.7 }, weights])[0]!.parts.map((p) => [p.startMin, p.endMin])).toEqual([[480, 570.7], [570.7, 615]]);
  });
  it("one training saved under two sports, or a run split in two, stays one part", () => {
    expect(recoveryWindows([{ sport: "run", startMin: 480, durationMin: 90 }, { sport: "trail_run", startMin: 483, durationMin: 88 }])[0]!.parts).toHaveLength(1);
    expect(recoveryWindows([{ sport: "run", startMin: 480, durationMin: 15 }, { sport: "run", startMin: 495, durationMin: 80 }])[0]!.parts).toMatchObject([{ startMin: 480, endMin: 575 }]);
  });
  it("is empty when no session of the block is long or hard", () => {
    expect(recoveryWindows([{ startMin: 480, durationMin: 40, rpe: 3 }, { startMin: 500, durationMin: 60, rpe: 3 }])).toEqual([]);
  });
  it("the timeline then shows one session and marks the meal after it", () => {
    const w = recoveryWindows([manual, { startMin: 485, durationMin: 88 }]);
    expect(trainingTimeline(DAY, mealTimeline([meal(at("07:00")), meal(at("10:00"))]), w).map((i) => (i.kind === "session" ? "session" : i.afterTraining))).toEqual([false, "session", true]);
  });
});

describe("trainingTimeline", () => {
  const long = recoveryWindows([{ startMin: 480, durationMin: 90 }]); // 8:00–9:30, window to 13:30
  const items = (meals: ReturnType<typeof meal>[]) => trainingTimeline(DAY, mealTimeline(meals), long).map((i) => (i.kind === "session" ? "session" : `${i.block.time}${i.afterTraining ? "*" : ""}${i.sessionBefore ? "|" : ""}`));

  it("puts the session between the meals and marks only those inside the window", () => {
    expect(items([meal(at("07:00")), meal(at("10:00")), meal(at("13:30")), meal(at("14:31"))])).toEqual(["07:00", "session", "10:00*|", "13:30*", "14:31"]);
  });
  it("does not count food eaten during the session as after it", () => {
    expect(items([meal(at("08:45")), meal(at("09:30"))])).toEqual(["session", "08:45|", "09:30*"]);
  });
  it("keeps the session when every meal was earlier or has no time", () => {
    expect(items([meal(at("06:30"))])).toEqual(["06:30", "session"]);
    expect(items([meal(null)])).toEqual(["session"]);
  });
  it("orders a meal after midnight behind an evening session", () => {
    const evening = recoveryWindows([{ startMin: 21 * 60, durationMin: 90 }]);
    expect(trainingTimeline(DAY, mealTimeline([meal(at("00:30", "2026-12-09"))]), evening).map((i) => i.kind)).toEqual(["session", "meals"]);
  });
  it("without sessions is just the blocks", () => {
    expect(trainingTimeline(DAY, mealTimeline([meal(at("07:00"))]), [])).toMatchObject([{ kind: "meals", afterTraining: false, sessionBefore: false }]);
  });
});

describe("preSessionCarbs", () => {
  it("sums carbs from 4 h to 1 h before the start, both ends included", () => {
    const meals = [meal(at("12:29"), 100), meal(at("12:30"), 40), meal(at("15:30"), 30.4), meal(at("15:31"), 100), meal(at("18:00"), 100)];
    expect(preSessionCarbs(DAY, meals, intervals())).toEqual({ status: "logged", carbsG: 70, incomplete: 0 });
  });
  it("counts meals that could change the sum", () => {
    expect(preSessionCarbs(DAY, [meal(at("13:00"), 50), meal(at("14:00"), null), meal(null, 80)], intervals())).toEqual({ status: "logged", carbsG: 50, incomplete: 2 });
  });
  it("says there is no data when no meal has a time, never zero", () => {
    expect(preSessionCarbs(DAY, [meal(null), meal(null)], intervals())).toEqual({ status: "noTimes", carbsG: null, incomplete: 2 });
  });
  it("tells an empty window and missing carbs apart", () => {
    expect(preSessionCarbs(DAY, [meal(at("08:00"))], intervals())).toEqual({ status: "noMeal", carbsG: null, incomplete: 0 });
    expect(preSessionCarbs(DAY, [meal(at("14:00"), null)], intervals())).toEqual({ status: "noCarbs", carbsG: null, incomplete: 1 });
  });
  it("is null for an easy session, an unreadable start or no meals", () => {
    expect(preSessionCarbs(DAY, [meal(at("14:00"))], { ...intervals(), rpe: 3 })).toBeNull();
    expect(preSessionCarbs(DAY, [meal(at("14:00"))], intervals(""))).toBeNull();
    expect(preSessionCarbs(DAY, [], intervals())).toBeNull();
  });
  it("is null when the window opens on the previous day (its meals are not in this day's log)", () => {
    expect(preSessionCarbs(DAY, [meal(at("09:00"))], intervals(at("03:59")))).toBeNull();
    expect(preSessionCarbs(DAY, [meal(at("00:00"))], intervals(at("04:00")))?.status).toBe("logged");
  });
  it("measures real hours on the night the clock moves forward", () => {
    // 29.03.2026: 2:00 → 3:00. Start 7:00 CEST; 4 h earlier is 3:00 CEST = 1:00 UTC; 1:59 CET is one minute too early.
    const day = "2026-03-29";
    const start = at("07:00", day, "+02:00");
    expect(preSessionCarbs(day, [meal(at("03:00", day, "+02:00"))], intervals(start))?.status).toBe("logged");
    expect(preSessionCarbs(day, [meal(at("01:59", day, "+01:00"))], intervals(start))?.status).toBe("noMeal");
  });
});

describe("lastMealBefore", () => {
  it("returns the closest earlier meal and ignores later ones", () => {
    const meals = [meal(at("08:00"), 40, "breakfast", 400), meal(at("14:20"), 40, "lunch", 650), meal(at("17:00"), 40, "dinner", 500)];
    expect(lastMealBefore(meals, at("16:30"))).toEqual({ minutesBefore: 130, mealType: "lunch", kcal: 650 });
  });
  it("adds up entries of one meal but not another meal type eaten next to it", () => {
    const meals = [meal(at("13:00"), 40, "lunch", 400), meal(at("13:05"), 10, "lunch", 100), meal(at("13:00"), 10, "snack", 90)];
    expect(lastMealBefore(meals, at("16:30"))).toEqual({ minutesBefore: 205, mealType: "lunch", kcal: 500 });
  });
  it("includes the 8 h edge and nothing beyond; the start itself is not before", () => {
    expect(lastMealBefore([meal(at("08:30"))], at("16:30"))?.minutesBefore).toBe(480);
    expect(lastMealBefore([meal(at("08:29"))], at("16:30"))).toBeNull();
    expect(lastMealBefore([meal(at("16:30"))], at("16:30"))).toBeNull();
    expect(lastMealBefore([meal(at("12:00"))], at("16:30"), { maxHours: 4 })).toBeNull();
  });
  it("is null without a timed meal or a readable start", () => {
    expect(lastMealBefore([meal(null)], at("16:30"))).toBeNull();
    expect(lastMealBefore([meal(at("12:00"))], "")).toBeNull();
  });
  it("works across midnight and keeps an unknown kcal unknown", () => {
    expect(lastMealBefore([meal(at("22:30", "2026-12-07"), 40, "dinner", null)], at("00:30"))).toEqual({ minutesBefore: 120, mealType: "dinner", kcal: null });
  });
  it("counts real hours on the night the clock moves back", () => {
    // 25.10.2026: 3:00 → 2:00, so 1:00 CEST to 5:00 CET is 5 h.
    expect(lastMealBefore([meal(at("01:00", "2026-10-25", "+02:00"))], at("05:00", "2026-10-25"))?.minutesBefore).toBe(300);
  });
});

describe("hasKnownStartTime", () => {
  it("treats a manual entry at 12:00 as a missing time", () => {
    expect(hasKnownStartTime({ source: "manual", started_at: at("12:00") })).toBe(false);
    expect(hasKnownStartTime({ source: "manual", started_at: at("12:01") })).toBe(true);
    expect(hasKnownStartTime({ source: "fit", started_at: at("12:00") })).toBe(true);
    expect(hasKnownStartTime({ source: "fit", started_at: "x" })).toBe(false);
  });
});
