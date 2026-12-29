import { describe, expect, it } from "vitest";
import { exerciseByKey } from "./strength-catalog";
import { parseReps, parseRest, parseRir, parseTempo } from "./strength-notation";
import {
  READY_PLAN_IDS,
  READY_PLAN_RULES,
  lighterReadyRows,
  readyPlan,
  readyPlanFor,
  readySessionMinutes,
  type ReadyPattern,
  type ReadyPlan,
  type ReadyRow,
} from "./strength-ready-plans";

const plans = READY_PLAN_IDS.map(readyPlan);
const each = plans.map((p) => [p.id, p] as const);
const byId = (id: ReadyPlan["id"]) => plans.find((p) => p.id === id)!;
const rowsOf = (p: ReadyPlan, week: number) => p.sessions.filter((s) => s.week === week).flatMap((s) => s.rows);
const strength = (rows: readonly ReadyRow[]) => rows.filter((r) => r.pattern !== "jump");
const setsOf = (rows: readonly ReadyRow[]) => strength(rows).reduce((sum, r) => sum + r.sets, 0);
const firstNumber = (r: ReadyRow) => Number.parseInt(r.repsText, 10);
const jumpsOf = (rows: readonly ReadyRow[]) => rows.filter((r) => r.pattern === "jump").reduce((sum, r) => sum + r.sets * firstNumber(r), 0);
const weeksOf = (p: ReadyPlan) => Array.from({ length: p.weeks }, (_, i) => i + 1);
const loadingWeeks = (p: ReadyPlan) => weeksOf(p).filter((w) => !p.easierWeeks.includes(w));

describe.each(each)("ready plan %s", (id, plan) => {
  it("has two sessions a week, 8 weeks (4 in the race season)", () => {
    expect(plan.weeks).toBe(id === "season" ? 4 : 8);
    for (const w of weeksOf(plan)) expect(plan.sessions.filter((s) => s.week === w).map((s) => s.label)).toEqual(["A", "B"]);
  });

  it("uses only catalogue exercises, one-sided ones written per side", () => {
    for (const r of plan.sessions.flatMap((s) => s.rows)) {
      const e = exerciseByKey(r.catalogKey);
      expect(e?.namePl).toBe(r.exercise);
      expect(r.repsText.includes("+")).toBe(e!.unilateral);
    }
  });

  it("is written in the notation the app reads, without kilograms", () => {
    for (const r of plan.sessions.flatMap((s) => s.rows)) {
      expect(parseReps(r.repsText).parsed, r.repsText).not.toBeNull();
      expect(parseRest(r.restText).parsed, r.restText).not.toBeNull();
      if (r.tempo !== "") expect(parseTempo(r.tempo).parsed, r.tempo).not.toBeNull();
      expect(JSON.stringify(r)).not.toMatch(/\d\s*(kg|%)/i);
    }
  });

  it("never goes to failure: at least two reps in reserve, jumps without effort", () => {
    for (const r of plan.sessions.flatMap((s) => s.rows)) {
      const rir = parseRir(r.rir).parsed;
      if (r.pattern === "jump") expect(r.rir).toBe("");
      else expect(rir?.kind === "rir" ? rir.value : 0).toBeGreaterThanOrEqual(READY_PLAN_RULES.minRir);
    }
  });

  it("covers squat, hinge, calf, hip and trunk in every session, both calf positions every week", () => {
    for (const s of plan.sessions) {
      const has = (p: ReadyPattern) => s.rows.some((r) => r.pattern === p && !r.optional);
      expect([has("squat"), has("hinge"), has("hip"), has("trunk")]).toEqual([true, true, true, true]);
      expect(has(s.label === "A" ? "calfStraight" : "calfBent")).toBe(true);
      expect(s.rows[0]!.notes[0]).toBe("warmUp");
    }
  });

  it("fits about 30–45 minutes, less in the first and the easier weeks", () => {
    for (const s of plan.sessions) {
      const min = readySessionMinutes(s.rows);
      const light = plan.easierWeeks.includes(s.week) || s.week <= 2;
      expect(min, `week ${s.week} ${s.label}`).toBeGreaterThanOrEqual(light ? 22 : 30);
      expect(min, `week ${s.week} ${s.label}`).toBeLessThanOrEqual(46);
    }
  });

  it("adds work slowly from one loading week to the next", () => {
    const weeks = loadingWeeks(plan);
    for (const [i, week] of weeks.entries()) {
      if (i === 0) continue;
      const before = rowsOf(plan, weeks[i - 1]!);
      const now = rowsOf(plan, week);
      expect(setsOf(now), `week ${week}`).toBeLessThanOrEqual(setsOf(before) * (1 + READY_PLAN_RULES.maxWeeklySetGrowth));
      expect(jumpsOf(now), `week ${week}`).toBeLessThanOrEqual(jumpsOf(before) * 1.25);
      // Within one exercise either the sets or the reps go up, never both.
      for (const [n, r] of now.entries()) {
        const old = before[n]!;
        if (old.catalogKey === r.catalogKey) expect(r.sets > old.sets && firstNumber(r) > firstNumber(old), `week ${week} ${r.catalogKey}`).toBe(false);
      }
    }
  });

  it("has a clearly easier week after every loading block", () => {
    for (const w of plan.easierWeeks) {
      const before = rowsOf(plan, w - 1);
      const now = rowsOf(plan, w);
      expect(setsOf(now)).toBeLessThanOrEqual(setsOf(before) * READY_PLAN_RULES.easierWeekShare);
      for (const [n, r] of now.entries()) {
        expect(r.sets).toBeLessThanOrEqual(before[n]!.sets);
        if (r.rir !== "") expect(r.rir >= before[n]!.rir).toBe(true);
      }
    }
  });

  it("gives each hard muscle work a sane weekly amount", () => {
    for (const w of weeksOf(plan)) {
      const rows = rowsOf(plan, w);
      for (const patterns of [["squat"], ["hinge"], ["calfStraight", "calfBent"]] as ReadyPattern[][]) {
        const sets = rows.filter((r) => patterns.includes(r.pattern)).reduce((sum, r) => sum + r.sets, 0);
        expect(sets).toBeGreaterThanOrEqual(4);
        expect(sets).toBeLessThanOrEqual(7);
      }
    }
  });
});

describe("ready plans", () => {
  it("jumps only where the level allows it, and few of them", () => {
    for (const p of plans) for (const w of weeksOf(p)) expect(jumpsOf(rowsOf(p, w))).toBeLessThanOrEqual(READY_PLAN_RULES.maxWeeklyJumps);
    for (const id of ["home", "gymStart"] as const) expect(byId(id).sessions.flatMap((s) => s.rows).some((r) => r.pattern === "jump")).toBe(false);
    expect(byId("gymRegular").sessions.every((s) => s.rows[0]!.pattern === "jump")).toBe(true);
    expect(byId("season").sessions.flatMap((s) => s.rows).filter((r) => r.pattern === "jump").every((r) => r.optional)).toBe(true);
  });

  it("the home plan and the season plan need no equipment at all", () => {
    // A bench, a box or a chair: catalogued as "own body weight" too, but they need something to lean on.
    const needsBench = ["bulgarian-split-squat", "single-leg-hip-thrust", "hip-thrust", "step-up", "box-jump", "bench-dip"];
    for (const id of ["home", "season"] as const) {
      for (const r of byId(id).sessions.flatMap((s) => s.rows)) {
        expect(exerciseByKey(r.catalogKey)!.equipment, r.catalogKey).toContain("bodyweight");
        expect(needsBench).not.toContain(r.catalogKey);
      }
    }
  });

  it("the season plan keeps the work low and brings no new squat, hinge or calf exercise", () => {
    const peak = Math.max(...weeksOf(byId("gymRegular")).map((w) => setsOf(rowsOf(byId("gymRegular"), w))));
    for (const w of weeksOf(byId("season"))) expect(setsOf(rowsOf(byId("season"), w))).toBeLessThanOrEqual(peak * 0.75);
    const main = (id: ReadyPlan["id"]) =>
      new Set(byId(id).sessions.flatMap((s) => s.rows).filter((r) => ["squat", "hinge", "calfStraight", "calfBent"].includes(r.pattern)).map((r) => r.catalogKey));
    for (const key of main("season")) {
      expect(main("home").has(key), key).toBe(true);
      expect(main("gymRegular").has(key), key).toBe(true);
    }
  });

  it("answers lead to one plan; the season plan only for someone who trains strength", () => {
    expect(readyPlanFor({ place: "home", level: "new", season: false })).toBe("home");
    expect(readyPlanFor({ place: "home", level: "new", season: true })).toBe("home");
    expect(readyPlanFor({ place: "gym", level: "new", season: true })).toBe("gymStart");
    expect(readyPlanFor({ place: "gym", level: "regular", season: false })).toBe("gymRegular");
    expect(readyPlanFor({ place: "home", level: "regular", season: true })).toBe("season");
    expect(readyPlanFor({ place: "gym", level: "regular", season: true })).toBe("season");
  });

  it("a lighter session drops the jumps and one set, leaves one more rep in reserve, keeps one set and the warm-up hint", () => {
    const rows = byId("gymRegular").sessions.find((s) => s.week === 5 && s.label === "A")!.rows;
    const light = lighterReadyRows(rows);
    expect(light.map((r) => r.pattern)).toEqual(["squat", "hinge", "calfStraight", "hip", "trunk"]);
    expect(light.map((r) => r.sets)).toEqual([3, 2, 2, 1, 1]);
    expect(light.every((r) => r.rir === "rir4")).toBe(true);
    expect(light[0]!.notes[0]).toBe("warmUp");
    expect(lighterReadyRows(light).every((r) => r.sets >= 1)).toBe(true);
    expect(rows[0]!.pattern).toBe("jump");
  });
});
