import { describe, expect, it } from "vitest";
import { addDays, daysBetween, isoWeekday } from "./calendar";
import type { BlockRace } from "./generator";
import { type LevelPlan, type LevelPlanInput, RACE_EVE_MAX_KM, RACE_WEEK_KM_SHARE, type RunningDays, buildPattern, generateLevelPlan, levelPhases, weeksToRace } from "./level-plan";
import { LEVEL_DISTANCE_KM, LEVEL_TABLE, type LevelKind, THIRD_HARD_DAY, ANY_RACE_SLOWEST_PACE, raceTimeFor, runnerLevel } from "./plan-levels";
import { formatPlanPaces } from "./plan-paces";
import { planWeekViolations, type StoredPlanDay } from "./plan-week";
import { SPECIFIC_PHASE_INTENSITY_SHARE, WEEK_RULES } from "./rules";

const TODAY = "2026-11-02"; // Monday
const KINDS: LevelKind[] = ["5k", "10k", "hm"];

const input = (over: Partial<LevelPlanInput> & { weeks?: number; km?: number } = {}): LevelPlanInput => {
  const { weeks = 14, km = LEVEL_DISTANCE_KM.hm, ...rest } = over;
  return {
    race: { date: addDays(TODAY, weeks * 7 - 1), distanceKm: km, name: "Start", priority: "A" },
    today: TODAY,
    baseWeeklyKm: 40,
    daysPerWeek: 5,
    targetSeconds: 5400,
    ...rest,
  };
};
const plan = (over: Parameters<typeof input>[0] = {}): LevelPlan => {
  const p = generateLevelPlan(input(over));
  if (!p) throw new Error("no plan");
  return p;
};

const stored = (p: LevelPlan, monday: string): StoredPlanDay[] =>
  p.days
    .filter((d) => d.date >= monday && d.date <= addDays(monday, 6))
    .map((d) => ({ date: d.date, unit: d.unit ?? null, distanceKm: d.distanceKm, work: d.workKm, kind: d.kind, phase: d.phase, fitted: true }));

/** Everything that must hold in any plan; returns the broken rules. */
function broken(p: LevelPlan, i: LevelPlanInput): string[] {
  const out: string[] = p.violations.map((v) => `${v.code}@${v.week}: ${v.message}`);
  const raceDate = i.race.date;
  let lastFull: number | null = null;
  for (const w of p.weeks) {
    const days = p.days.filter((d) => d.week === w.index);
    const runs = days.filter((d) => d.kind === "run");
    const say = (text: string) => out.push(`week ${w.index} (${w.phase}/${w.kind}): ${text}`);
    if (runs.some((d) => !Number.isInteger(d.distanceKm) || d.distanceKm < 3)) say("run shorter than 3 km or not in whole km");
    if (new Set(days.map((d) => d.date)).size !== days.length) say("two runs on one day");
    if (runs.filter((d) => d.date < raceDate).length > i.daysPerWeek) say(`${runs.length} runs for ${i.daysPerWeek} days`);
    const limit = w.phase === "S" ? SPECIFIC_PHASE_INTENSITY_SHARE : WEEK_RULES.maxIntensityShare;
    if (w.hardKm > w.volumeKm * limit + 1e-6) say(`hard ${w.hardKm} of ${w.volumeKm} km`);
    const long = runs.find((d) => d.long);
    if (long && runs.some((d) => !d.quality && d.distanceKm > long.distanceKm)) say("an easy run longer than the long run");
    const elite = p.level.seconds <= THIRD_HARD_DAY.maxSeconds[p.level.kind] && i.daysPerWeek >= THIRD_HARD_DAY.minRunningDays && !i.calmer;
    if (w.hardDays > (i.calmer ? 1 : elite ? 3 : 2)) say(`${w.hardDays} hard days`);
    const hardDates = runs.filter((d) => d.quality).map((d) => d.date);
    if (hardDates.some((a) => hardDates.some((b) => daysBetween(a, b) === 1))) say("hard days next to each other");
    if (w.kind === "build") {
      if (lastFull !== null && w.volumeKm > lastFull * 1.1 + 1e-9) say(`jump ${lastFull} → ${w.volumeKm}`);
      if (lastFull === null && w.volumeKm > Math.max(15, Math.round(i.baseWeeklyKm))) say(`starts at ${w.volumeKm} km`);
      lastFull = w.volumeKm;
    }
    if (w.kind === "recovery" && lastFull !== null && w.volumeKm > lastFull * 0.8 + 1e-9) say(`rest week ${w.volumeKm} after ${lastFull}`);
    const texts = days.flatMap((d) => [d.title, d.description, formatPlanPaces(d.workKm, d.paces)]).concat(w.key?.pace ?? "");
    if (texts.some((s) => /\d:[6-9]\d|--:--|NaN|undefined|Infinity/.test(s))) say(`bad text: ${texts.find((s) => /\d:[6-9]\d|--:--|NaN|undefined|Infinity/.test(s))}`);
    // the week as the plan screen checks it: calendar days, no phase or level known but the stored ones
    if (w.kind !== "race" || w.index === p.weeks.length) {
      for (const v of planWeekViolations(stored(p, w.monday), stored(p, addDays(w.monday, -7)), "B")) say(`plan screen: ${v.code} ${v.message}`);
    }
  }
  // the end of the plan gets lighter
  const lighter = p.weeks.find((w) => w.kind === "taper");
  if (lighter && lastFull !== null && lighter.volumeKm >= lastFull) out.push("the lighter week is not lighter");
  const beforeRace = p.days.filter((d) => d.week === p.weeks.length && d.date < raceDate).reduce((s, d) => s + d.distanceKm, 0);
  if (lighter && !p.weeks.at(-1)!.otherRaces.length && beforeRace >= lighter.volumeKm) out.push(`race week ${beforeRace} km ≥ ${lighter.volumeKm} km`);
  for (const d of p.days) {
    const before = daysBetween(d.date, raceDate);
    if (d.kind === "race" || before < 0) continue;
    if (d.long && before <= 5) out.push(`long run ${before} days before the race`);
    if (d.quality && before <= 3) out.push(`hard run ${before} days before the race`);
  }
  // other races: each in the plan or named as missing, no hard running on their day or the day before
  const inPlan = (r: BlockRace) => p.days.some((d) => d.kind === "race" && d.raceId === r.id && d.date === r.date && d.distanceKm === r.distanceKm);
  for (const r of i.otherRaces ?? []) {
    if (r.date < p.start || r.date > p.end || p.weeks.length === 0) continue;
    const missing = p.missingRaces.some((m) => m.race === r);
    if (inPlan(r) === missing) out.push(`race ${r.date} ${missing ? "both in the plan and missing" : "lost"}`);
    if (!missing && p.days.some((d) => d.kind === "run" && d.date === r.date)) out.push(`a run on the day of the race ${r.date}`);
    if (p.days.some((d) => (d.quality || d.long) && [0, 1].includes(daysBetween(d.date, r.date)))) out.push(`hard or long run just before the race ${r.date}`);
  }
  for (const w of p.weeks) {
    const days = p.days.filter((d) => d.week === w.index);
    if (Math.abs(w.volumeKm - days.reduce((s, d) => s + d.distanceKm, 0)) > 0.05) out.push(`week ${w.index}: km do not add up`);
    if (days.length > Math.max(i.daysPerWeek, days.filter((d) => d.kind === "race").length + 1) + (w.index === p.weeks.length ? 2 : 0)) out.push(`week ${w.index}: ${days.length} days`);
  }
  const races = p.days.filter((d) => d.kind === "race" && d.date === raceDate);
  if (p.weeks.length > 0 && races.length !== 1) out.push("no race day");
  return out;
}

describe("any level, volume, days and length", () => {
  const cases: { name: string; input: LevelPlanInput }[] = [];
  for (const kind of KINDS) {
    const rows = LEVEL_TABLE[kind];
    const slowest = rows[0]!.seconds;
    const fastest = rows.at(-1)!.seconds;
    const times = [slowest * 1.3, slowest, ...[0.3, 0.6, 0.85].map((x) => Math.round(slowest - (slowest - fastest) * x)), fastest, fastest * 0.95];
    for (const seconds of times) {
      for (const base of [10, 15, 22, 33, 47, 70, 120]) {
        for (const days of [3, 4, 5, 6, 7] as RunningDays[]) {
          for (const weeks of [1, 2, 3, 6, 9, 12, 16, 23]) {
            const over = { km: LEVEL_DISTANCE_KM[kind], targetSeconds: seconds, baseWeeklyKm: base, daysPerWeek: days, weeks };
            cases.push({ name: `${kind} ${Math.round(seconds)}s ${base}km ${days}d ${weeks}w`, input: input(over) });
          }
        }
      }
    }
  }
  // The suite takes a spread sample; every combination (a longer run by hand): PLAN_FULL=1 npx vitest run src/level-plan.test.ts
  const full = process.env.PLAN_FULL === "1";
  const sample = full ? cases : cases.filter((_, i) => i % 11 === 0);
  const check = (list: { name: string; input: LevelPlanInput }[]) =>
    list.flatMap((c) => {
      const p = generateLevelPlan(c.input);
      return p ? broken(p, c.input).map((b) => `${c.name} — ${b}`) : [`${c.name} — no plan`];
    });

  it("no week breaks the rules", { timeout: 120_000 }, () => {
    expect(cases.length).toBeGreaterThan(5000);
    expect(check(sample).slice(0, 15)).toEqual([]);
  });

  it("calmer plans, races in between and a race on any weekday", { timeout: 120_000 }, () => {
    const some = cases.filter((_, i) => i % (full ? 23 : 211) === 0);
    const variants = some.flatMap((c, i) => {
      const weeks = weeksToRace(TODAY, c.input.race.date);
      const other = (day: number, km: number): BlockRace => ({ date: addDays(TODAY, day), distanceKm: km, name: "Bieg B", priority: "B", id: `b${day}` });
      const otherRaces = weeks > 7 ? [other(3 * 7 + (i % 7), 5), other(5 * 7 + ((i + 3) % 7), 10)] : [];
      return [
        { name: `${c.name} calmer`, input: { ...c.input, calmer: true } },
        { name: `${c.name} other races ${i % 7}`, input: { ...c.input, otherRaces } },
        {
          name: `${c.name} many races ${i % 7}`,
          input: { ...c.input, otherRaces: [i % 7, (i + 1) % 7, 7, 13, 14 + (i % 7), (weeks - 2) * 7 + 6, (weeks - 1) * 7 + (i % 6), (weeks - 1) * 7 + ((i + 2) % 6)].filter((d, k, all) => d >= 0 && all.indexOf(d) === k).map((d) => other(d, d % 2 ? 5 : 10)) },
        },
        ...[1, 2, 3, 4, 5, 6].map((k) => ({ name: `${c.name} race ${k} days earlier`, input: { ...c.input, race: { ...c.input.race, date: addDays(c.input.race.date, -k) } } })),
      ];
    });
    expect(check(variants).slice(0, 15)).toEqual([]);
  });
});

describe("the runner's own numbers win over the table", () => {
  it.each([
    { base: 30, days: 4 as const, target: 5400 },
    { base: 45, days: 6 as const, target: 4500 },
    { base: 20, days: 5 as const, target: 4200 },
  ])("starts from $base km and never jumps to the level's km", ({ base, days, target }) => {
    const p = plan({ baseWeeklyKm: base, daysPerWeek: days, targetSeconds: target });
    expect(p.weeks[0]!.volumeKm).toBe(base);
    expect(Math.max(...p.weeks.map((w) => (w.kind === "build" ? w.volumeKm : 0)))).toBeLessThan(p.level.peakKm);
    expect(p.notes.map((n) => n.code)).toContain("farFromVolume");
  });

  it("someone who already runs more keeps the volume", () => {
    const p = plan({ baseWeeklyKm: 70, daysPerWeek: 6, targetSeconds: 7200 });
    expect(p.reason).toEqual({ code: "keepsVolume", km: 70 });
    expect(p.weeks.filter((w) => w.kind === "build").every((w) => w.volumeKm === 70)).toBe(true);
  });

  it("fewer days than the level usually runs give a lower peak", () => {
    const five = plan({ baseWeeklyKm: 50, daysPerWeek: 5 });
    const six = plan({ baseWeeklyKm: 50, daysPerWeek: 6 });
    const peak = (p: LevelPlan) => Math.max(...p.weeks.filter((w) => w.kind === "build").map((w) => w.volumeKm));
    expect(peak(five)).toBeLessThan(peak(six));
    expect(five.reason.code).toBe("limitedByDays");
    expect(six.reason).toEqual({ code: "reachesLevel", fromKm: 50, peakKm: 70 });
  });
});

describe("raceTimeFor", () => {
  it.each([
    { km: 21.0975, typed: 5400, want: 5400 },
    { km: 21.0975, typed: 105, want: 6300 }, // "1:45"
    { km: 5, typed: 1200, want: 1200 },
    { km: 10, typed: 300, want: null }, // "5:00" for 10 km
    { km: 10, typed: null, want: null },
  ])("$km km, $typed s → $want", ({ km, typed, want }) => expect(raceTimeFor(km, typed)).toBe(want));

  it("a slow mountain race is a real time when any race may be entered", () => {
    expect(raceTimeFor(20, 5 * 3600)).toBeNull();
    expect(raceTimeFor(20, 5 * 3600, ANY_RACE_SLOWEST_PACE)).toBe(5 * 3600);
    expect(raceTimeFor(3, 6000, ANY_RACE_SLOWEST_PACE)).toBe(6000); // a vertical kilometre, 3 km in 1:40:00
    expect(raceTimeFor(42.195, 2700, ANY_RACE_SLOWEST_PACE)).toBeNull(); // "45:00" for a marathon
    expect(raceTimeFor(42.195, 390, ANY_RACE_SLOWEST_PACE)).toBe(23_400); // "6:30" for a marathon
    expect(raceTimeFor(10, 300, ANY_RACE_SLOWEST_PACE)).toBeNull(); // "5:00" is a pace, not five hours
  });
});

describe("the table", () => {
  it("gives its own rows back and mixes between them", () => {
    for (const kind of KINDS) for (const r of LEVEL_TABLE[kind]) expect(runnerLevel(kind, r.seconds)).toMatchObject({ peakKm: r.peakKm, days: r.days, longKm: r.longKm });
    expect(runnerLevel("hm", 5250)).toMatchObject({ peakKm: 74, longKm: 21.5 });
    expect(runnerLevel("hm", 9000)).toMatchObject({ peakKm: 45, longKm: 17 });
    expect(runnerLevel("hm", 3600)).toMatchObject({ peakKm: 155, longKm: 30 });
  });

  it("a faster target never means fewer km or a shorter long run", () => {
    for (const kind of KINDS) {
      const rows = LEVEL_TABLE[kind];
      let last = runnerLevel(kind, rows[0]!.seconds);
      for (let s = rows[0]!.seconds; s >= rows.at(-1)!.seconds; s -= 10) {
        const now = runnerLevel(kind, s);
        expect(now.peakKm).toBeGreaterThanOrEqual(last.peakKm);
        expect(now.longKm).toBeGreaterThanOrEqual(last.longKm);
        last = now;
      }
    }
  });
});

describe("half marathon: 2:00, 1:30, 1:15 and 1:10 are different plans", () => {
  const at = (targetSeconds: number, baseWeeklyKm: number, daysPerWeek: RunningDays) => plan({ targetSeconds, baseWeeklyKm, daysPerWeek });
  it.each([
    { time: 7200, base: 35, days: 4 as const, peak: 45, long: 17, race: "17 km, w tym 3×2 km", hard: 2 },
    { time: 5400, base: 55, days: 6 as const, peak: 70, long: 21, race: "21 km, w tym 3×3 km", hard: 2 },
    { time: 4500, base: 85, days: 7 as const, peak: 108, long: 26, race: "26 km, w tym 3×5 km", hard: 3 },
    { time: 4200, base: 105, days: 7 as const, peak: 130, long: 28, race: "28 km, w tym 3×5 km", hard: 3 },
  ])("$time s: $peak km, long run $long km", ({ time, base, days, peak, long, race, hard }) => {
    const p = at(time, base, days);
    const build = p.weeks.filter((w) => w.kind === "build");
    expect(Math.max(...build.map((w) => w.volumeKm))).toBe(peak);
    expect(Math.max(...build.map((w) => w.longKm))).toBe(long);
    expect(Math.max(...build.map((w) => w.hardDays))).toBe(hard);
    // the biggest race-pace long run is three weeks before the race
    expect(p.weeks.at(-3)).toMatchObject({ phase: "S", kind: "build", key: { title: race, zone: "THM", long: true } });
  });

  it("race pace comes every race-specific week, in long runs", () => {
    const p = at(5400, 55, 6);
    const specific = p.weeks.filter((w) => w.phase === "S");
    expect(specific).toHaveLength(3);
    for (const w of specific) expect(w.key?.zone).toBe("THM");
    expect(p.days.find((d) => (d.workKm.THM ?? 0) > 0)?.description).toContain("4:16/km");
  });
});

describe("5 km and 10 km", () => {
  it.each([
    { km: 10, time: 3300, base: 30, days: 4 as const, zone: "T10K", pace: "5:30/km" },
    { km: 10, time: 2400, base: 52, days: 6 as const, zone: "T10K", pace: "4:00/km" },
    { km: 5, time: 1620, base: 24, days: 4 as const, zone: "T5K", pace: "5:24/km" },
    { km: 5, time: 1200, base: 45, days: 5 as const, zone: "T5K", pace: "4:00/km" },
  ])("$km km in $time s: race-pace sessions at $pace", ({ km, time, base, days, zone, pace }) => {
    const p = plan({ km, targetSeconds: time, baseWeeklyKm: base, daysPerWeek: days, weeks: 12 });
    const specific = p.weeks.filter((w) => w.phase === "S" || w.kind === "taper");
    expect(specific.length).toBeGreaterThanOrEqual(3);
    for (const w of specific) expect(w.key).toMatchObject({ zone, pace });
  });

  it("distances in between use the nearest table through the same form", () => {
    const p = plan({ km: 15, targetSeconds: 15 * 270, baseWeeklyKm: 45, weeks: 12 });
    expect(p.level.kind).toBe("10k");
    expect(p.level.seconds).toBeLessThan(2700);
    expect(p.racePace).toBe(270);
  });
});

describe("third hard day", () => {
  const hard = (over: Parameters<typeof input>[0]) => Math.max(...plan(over).weeks.map((w) => w.hardDays));
  it.each([
    { km: LEVEL_DISTANCE_KM.hm, limit: 4500 },
    { km: 10, limit: 2040 },
    { km: 5, limit: 975 },
  ])("$km km: from $limit s and only with 6 days", ({ km, limit }) => {
    const base = { km, baseWeeklyKm: 90 };
    expect(hard({ ...base, targetSeconds: limit, daysPerWeek: 6 })).toBe(3);
    expect(hard({ ...base, targetSeconds: limit, daysPerWeek: 5 })).toBe(2);
    expect(hard({ ...base, targetSeconds: limit + 1, daysPerWeek: 6 })).toBe(2);
    expect(hard({ ...base, targetSeconds: limit, daysPerWeek: 6, calmer: true })).toBe(1);
  });
});

describe("what the runner types and what the profile says", () => {
  it("a lab threshold wins over the calculated one", () => {
    const p = plan({ profile: { labThresholdPace: 250 } });
    expect(p.paces.Q!.fast).toBe(250);
    const day = p.days.find((d) => (d.workKm.Q ?? 0) > 0)!;
    expect(day.description).toContain("4:10–4:15/km");
  });

  it("a recent result alone is enough, also on another distance", () => {
    const p = plan({ targetSeconds: null, result: { distanceKm: 10, seconds: 2700 } });
    expect(p.level.kind).toBe("hm");
    expect(p.racePace).toBeGreaterThan(280);
    expect(p.racePace).toBeLessThan(290);
    expect(p.notes).toEqual([]);
  });

  it("a target far ahead of the present level does not set the paces or the level", () => {
    const p = plan({ targetSeconds: 4500, result: { distanceKm: 10, seconds: 3000 } });
    expect(p.notes.map((n) => n.code)).toContain("targetFasterThanForm");
    expect(p.level.seconds).toBeGreaterThan(6000);
    expect(p.paces.THM!.fast).toBeGreaterThan(280);
    expect(p.paces.E!.fast).toBeGreaterThan(p.paces.THM!.slow);
  });

  it("a target slower than an old result keeps the training on the slower side", () => {
    const p = plan({ targetSeconds: 7200, profile: { t10k: 240 } });
    expect(p.paces.E).toEqual(plan({ targetSeconds: 7200 }).paces.E);
    expect(p.racePace).toBeCloseTo(7200 / 21.0975);
  });

  it("no target, result or profile, or a marathon: no level plan", () => {
    expect(generateLevelPlan(input({ targetSeconds: null }))).toBeNull();
    expect(generateLevelPlan(input({ km: 42.195, targetSeconds: 12600 }))).toBeNull();
  });
});

describe("calendar", () => {
  it("phases: base, strengthening, race-specific, two lighter weeks", () => {
    expect(levelPhases(14)).toEqual(["B", "B", "B", "B", "B+", "B+", "B+", "B+", "S", "S", "S", "S", "T", "T"]);
    expect(levelPhases(1)).toEqual(["T"]);
    expect(levelPhases(0)).toEqual([]);
  });

  it("at most three full weeks in a row, and the last ones before the lighter week are full", () => {
    for (let n = 1; n <= 40; n++) {
      const p = buildPattern(n);
      expect(p).toHaveLength(n);
      expect(p.join(",")).not.toContain("build,build,build,build");
      expect(p[0]).toBe("build");
      expect(p.at(-1)).toBe("build");
    }
    expect(buildPattern(11).filter((k) => k === "recovery")).toHaveLength(2);
  });

  it("race too close: no weeks; short time is said openly", () => {
    const late = generateLevelPlan(input({ today: "2026-11-03", race: { date: "2026-11-05", distanceKm: 10, name: "X", priority: "A" }, targetSeconds: 3000 }))!;
    expect(late.weeks).toEqual([]);
    expect(late.days).toEqual([]);
    expect(late.notes).toEqual([]);
    expect(plan({ weeks: 5 }).notes).toContainEqual({ code: "shortTime", weeks: 5, usualWeeks: 12 });
  });

  it("a B race replaces the hard session of its week", () => {
    const other: BlockRace = { date: addDays(TODAY, 4 * 7 + 5), distanceKm: 10, name: "Dycha", priority: "B", id: "b" };
    const p = plan({ otherRaces: [other] });
    const week = p.days.filter((d) => d.week === 5);
    expect(week.find((d) => d.kind === "race")).toMatchObject({ raceId: "b", title: "Dycha" });
    expect(week.filter((d) => d.quality).length).toBeLessThanOrEqual(1);
    expect(week.filter((d) => d.long).map((d) => isoWeekday(d.date))).toEqual([3]);
  });

  it("two races in one week and one in the race week are all in the plan", () => {
    const at = (date: string, distanceKm: number, id: string): BlockRace => ({ date, distanceKm, name: id, priority: "C", id });
    const p = generateLevelPlan({
      ...input(),
      race: { date: "2027-03-14", distanceKm: LEVEL_DISTANCE_KM.hm, name: "Połówka", priority: "A", id: "main" },
      today: "2026-12-10",
      otherRaces: [at("2027-02-06", 5, "sob"), at("2027-02-07", 10, "niedz"), at("2027-02-07", 3, "drugi"), at("2027-03-10", 5, "sroda")],
    })!;
    expect(p.days.filter((d) => d.kind === "race").map((d) => d.raceId)).toEqual(["sob", "niedz", "sroda", "main"]);
    expect(p.days.filter((d) => d.date === "2027-03-10")).toHaveLength(1);
    expect(p.missingRaces).toMatchObject([{ race: { id: "drugi" }, reason: "sameDay" }]);
    const last = p.weeks.at(-1)!;
    expect(last.key).toMatchObject({ title: "Połówka", race: true });
    expect(last.otherRaces).toEqual([{ date: "2027-03-10", title: "sroda" }]);
    expect(last.hardDays).toBe(0);
    expect(p.violations).toEqual([]);
  });

  it("an extra race on any weekday leaves the week most of its km; only the hard session gives way", { timeout: 60_000 }, () => {
    const low: string[] = [];
    for (const [kind, targetSeconds, baseWeeklyKm] of [["hm", 6000, 45], ["hm", 7200, 25], ["hm", 4500, 85], ["10k", 3000, 35], ["10k", 2100, 75], ["5k", 1500, 20], ["5k", 1000, 65]] as const) {
      for (const daysPerWeek of [3, 4, 5, 6, 7] as const) {
        const over = { km: LEVEL_DISTANCE_KM[kind], targetSeconds, baseWeeklyKm, daysPerWeek };
        const without = plan(over);
        for (const distanceKm of [5, 10]) {
          for (let day = 0; day < 13 * 7; day++) {
            const race: BlockRace = { date: addDays(TODAY, day), distanceKm, name: "Bieg C", priority: "C", id: "x" };
            const p = plan({ ...over, otherRaces: [race] });
            const own = Math.floor(day / 7);
            // the race's own week, and the one before it when its long run has to move
            for (const i of day % 7 < 2 && own > 0 ? [own - 1, own] : [own]) {
              const w = p.weeks[i]!;
              const usual = without.weeks[i]!;
              const name = `${kind} ${targetSeconds}s ${daysPerWeek}d, ${distanceKm} km on day ${day}: week ${i + 1} (${usual.kind})`;
              if (w.volumeKm < usual.volumeKm * RACE_WEEK_KM_SHARE && !w.lessForRaces) low.push(`${name} ${usual.volumeKm} → ${w.volumeKm} km`);
              if (w.lessForRaces && usual.kind === "build" && baseWeeklyKm >= 25) low.push(`${name} only ${w.volumeKm} of ${usual.volumeKm} km`);
              if (w.volumeKm > usual.volumeKm + 3 && usual.kind !== "build") low.push(`${name} grows ${usual.volumeKm} → ${w.volumeKm} km`);
              if (w.hardDays > 0) low.push(`${name} has a hard session`);
            }
          }
        }
      }
    }
    expect(low.slice(0, 15)).toEqual([]);
  });

  it("two races and only three running days: fewer km, and the week says why", () => {
    const at = (day: number): BlockRace => ({ date: addDays(TODAY, day), distanceKm: 5, name: "Bieg C", priority: "C", id: `c${day}` });
    const p = plan({ targetSeconds: 6000, baseWeeklyKm: 45, daysPerWeek: 3, otherRaces: [at(47), at(48)] });
    expect(p.weeks[6]).toMatchObject({ lessForRaces: true, longKm: 8 });
    expect(p.weeks.filter((w) => w.lessForRaces)).toHaveLength(1);
  });

  it("long runs are at least two days apart, whatever two races a week has; without room for one the km stay", { timeout: 60_000 }, () => {
    const wrong: string[] = [];
    let withoutLong = 0;
    for (const [kind, targetSeconds, baseWeeklyKm] of [["hm", 6000, 45], ["10k", 2700, 50], ["5k", 1200, 40]] as const) {
      for (const daysPerWeek of [3, 4, 5, 6, 7] as const) {
        const over = { km: LEVEL_DISTANCE_KM[kind], targetSeconds, baseWeeklyKm, daysPerWeek };
        const without = plan(over);
        for (const week of [0, 1, 2, 6, 7, 11, 12, 13]) {
          for (let a = 0; a < 8; a++) {
            for (let b = a + 1; b < 9; b++) {
              const at = (day: number): BlockRace => ({ date: addDays(TODAY, week * 7 + day), distanceKm: 5, name: "Bieg C", priority: "C", id: `c${day}` });
              const p = plan({ ...over, otherRaces: [at(a), at(b)] });
              const name = `${kind} ${daysPerWeek}d, week ${week + 1}, races on days ${a} and ${b}`;
              const long = p.days.filter((d) => d.long).map((d) => d.date);
              long.slice(1).forEach((date, i) => {
                if (daysBetween(long[i]!, date) < 2) wrong.push(`${name}: long runs on ${long[i]} and ${date}`);
              });
              for (const d of p.days.filter((x) => x.kind === "run")) {
                // Monday is short after the long run of the day before, when this week's long run is not on Sunday
                const before = p.days.find((x) => x.long && daysBetween(x.date, d.date) === 1);
                const longSunday = p.days.some((x) => x.week === d.week && x.long && isoWeekday(x.date) === 7);
                if (before && isoWeekday(d.date) === 1 && !longSunday && d.distanceKm > Math.max(3, before.distanceKm * 0.6)) wrong.push(`${name}: ${d.distanceKm} km the day after ${before.distanceKm} km`);
                // and so is the day before a race
                const eve = p.days.some((x) => x.kind === "race" && daysBetween(d.date, x.date) === 1);
                if (eve && (d.distanceKm > RACE_EVE_MAX_KM || d.long || d.quality)) wrong.push(`${name}: ${d.title} on ${d.date}, the day before a race`);
              }
              const w = p.weeks[week]!;
              if (w.longKm === 0) withoutLong++;
              // the plan compares with its own week without races, which can be a few km off the week of a plan without them
              if (w.volumeKm < without.weeks[week]!.volumeKm * (RACE_WEEK_KM_SHARE - 0.05) && !w.lessForRaces) wrong.push(`${name}: ${w.volumeKm} of ${without.weeks[week]!.volumeKm} km`);
              if (daysPerWeek >= 5 && w.volumeKm < without.weeks[week]!.volumeKm * (RACE_WEEK_KM_SHARE - 0.05)) wrong.push(`${name}: only ${w.volumeKm} of ${without.weeks[week]!.volumeKm} km`);
            }
          }
        }
      }
    }
    expect(wrong.slice(0, 15)).toEqual([]);
    expect(withoutLong).toBeGreaterThan(0);
  });

  it("a long run moved to the middle of the week: Monday after Sunday's long run is free or short, also with 3 and 4 days", () => {
    const at = (day: number): BlockRace => ({ date: addDays(TODAY, day), distanceKm: 5, name: "Bieg C", priority: "C", id: `c${day}` });
    for (const [daysPerWeek, races] of [[3, [11, 14]], [3, [13]], [4, [12]]] as const) {
      const p = plan({ targetSeconds: 6000, baseWeeklyKm: 45, daysPerWeek, otherRaces: races.map(at) });
      const sunday = p.days.find((d) => d.week === 1 && d.long)!;
      expect(isoWeekday(sunday.date)).toBe(7);
      const second = p.days.filter((d) => d.week === 2);
      expect(isoWeekday(second.find((d) => d.long)!.date)).toBeLessThan(5);
      expect(second.find((d) => isoWeekday(d.date) === 1)?.distanceKm ?? 0).toBeLessThanOrEqual(sunday.distanceKm * 0.6);
    }
  });

  it("week 1 has no long run the day before, so its Monday is not cut", () => {
    const races = [2, 4].map((day): BlockRace => ({ date: addDays(TODAY, day), distanceKm: 5, name: "Bieg C", priority: "C", id: `c${day}` }));
    const p = plan({ km: 5, targetSeconds: 1300, baseWeeklyKm: 50, daysPerWeek: 5, otherRaces: races });
    const easy = p.days.filter((d) => d.week === 1 && d.kind === "run");
    expect(p.weeks[0]!.longKm).toBe(0);
    expect(easy.map((d) => isoWeekday(d.date))).toEqual([1, 6, 7]);
    expect(easy[0]!.distanceKm).toBeGreaterThanOrEqual(easy[2]!.distanceKm);
  });

  it("the day before a race is free or a short easy run", () => {
    const races = [45, 47].map((day): BlockRace => ({ date: addDays(TODAY, day), distanceKm: 5, name: "Bieg C", priority: "C", id: `c${day}` }));
    const p = plan({ targetSeconds: 6000, baseWeeklyKm: 45, daysPerWeek: 6, otherRaces: races });
    const friday = p.days.find((d) => d.date === addDays(TODAY, 46))!;
    expect(friday).toMatchObject({ kind: "run", long: false, quality: false });
    expect(friday.distanceKm).toBeLessThanOrEqual(RACE_EVE_MAX_KM);
  });

  it("planning again in the middle of a block gives no warning about a unit of the week before", () => {
    const stored = (days: LevelPlan["days"]): StoredPlanDay[] =>
      days.map((d) => ({ date: d.date, unit: d.unit ?? null, distanceKm: d.distanceKm, work: d.workKm, kind: d.kind, phase: d.phase, fitted: true }));
    const wrong: string[] = [];
    for (const [km, targetSeconds, baseWeeklyKm] of [[LEVEL_DISTANCE_KM.hm, 6000, 45], [10, 2700, 50], [5, 1200, 40]] as const) {
      for (const daysPerWeek of [3, 4, 5, 6, 7] as const) {
        const over = { km, targetSeconds, baseWeeklyKm, daysPerWeek };
        const old = plan(over);
        for (let week = 1; week <= 10; week++) {
          const before = old.days.filter((d) => d.week === week);
          const again = plan({ ...over, today: addDays(TODAY, week * 7 - 4), race: input(over).race, baseWeeklyKm: old.weeks[week - 1]!.volumeKm, lastUnits: before.flatMap((d) => d.unit ?? []) });
          const found = planWeekViolations(stored(again.days.filter((d) => d.week === 1)), stored(before));
          wrong.push(...found.map((v) => `${km} km, ${daysPerWeek} days, week ${week + 1}: ${v.message}`));
        }
      }
    }
    expect(wrong).toEqual([]);
  });

  it("a planned lighter week before a Monday race stays lighter", () => {
    const recovery = plan().weeks.find((w) => w.kind === "recovery")!;
    const p = plan({ otherRaces: [{ date: addDays(TODAY, recovery.index * 7), distanceKm: 5, name: "Piątka", priority: "C", id: "x" }] });
    const w = p.weeks[recovery.index - 1]!;
    expect(w).toMatchObject({ kind: "recovery", hardDays: 0 });
    expect(w.volumeKm).toBeLessThanOrEqual(recovery.volumeKm);
  });

  it("days: hard on Tuesday and Friday, long on Sunday", () => {
    const week = plan({ baseWeeklyKm: 55 }).days.filter((d) => d.week === 1);
    expect(week.filter((d) => d.quality).map((d) => isoWeekday(d.date))).toEqual([2, 5]);
    expect(week.filter((d) => d.long).map((d) => isoWeekday(d.date))).toEqual([7]);
  });
});
