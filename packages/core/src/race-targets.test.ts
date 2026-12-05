import { describe, expect, it } from "vitest";
import { RACE_TARGETS, TEMPO_HUB_DISTANCES, raceTargetBySlug, raceTargetFaqValues, raceTargetPlan, tempoHubRows } from "./race-targets";

describe("10 km goals 41-49 min", () => {
  const pace = (slug: string) => raceTargetPlan(raceTargetBySlug(slug)!).averagePace;

  it("average pace is time / 10 km, rounded by helpers", () => {
    expect(pace("10-km-41-min")).toBe("4:06");
    expect(pace("10-km-43-min")).toBe("4:18");
    expect(pace("10-km-44-min")).toBe("4:24");
    expect(pace("10-km-46-min")).toBe("4:36");
    expect(pace("10-km-47-min")).toBe("4:42");
    expect(pace("10-km-49-min")).toBe("4:54");
  });

  it("splits sum to the goal time", () => {
    for (const m of [41, 43, 44, 46, 47, 49]) {
      const plan = raceTargetPlan(raceTargetBySlug(`10-km-${m}-min`)!);
      expect(plan.even).toHaveLength(10);
      expect(plan.even[9]!.elapsedSeconds).toBeCloseTo(m * 60, 6);
    }
  });
});

describe("race targets", () => {
  it("ma unikalne adresy i znajduje cel po adresie", () => {
    expect(new Set(RACE_TARGETS.map((r) => r.slug)).size).toBe(RACE_TARGETS.length);
    expect(raceTargetBySlug("maraton-4-00")?.targetSeconds).toBe(14400);
    expect(raceTargetBySlug("nie-ma")).toBeUndefined();
  });

  it("półmaraton 2:00 → tempo 5:41/km", () => {
    const plan = raceTargetPlan(raceTargetBySlug("polmaraton-2-00")!);
    expect(plan.averagePace).toBe("5:41");
  });

  it("maraton 4:00 → tempo 5:41/km; maraton 3:30 → 4:59/km", () => {
    expect(raceTargetPlan(raceTargetBySlug("maraton-4-00")!).averagePace).toBe("5:41");
    expect(raceTargetPlan(raceTargetBySlug("maraton-3-30")!).averagePace).toBe("4:59");
  });

  it("nowe cele: tempo 4:59, 6:24, 5:20, 6:24", () => {
    const pace = (slug: string) => raceTargetPlan(raceTargetBySlug(slug)!).averagePace;
    expect(pace("polmaraton-1-45")).toBe("4:59");
    expect(pace("polmaraton-2-15")).toBe("6:24");
    expect(pace("maraton-3-45")).toBe("5:20");
    expect(pace("maraton-4-30")).toBe("6:24");
    expect(RACE_TARGETS).toHaveLength(152);
  });

  it("batch of 13 extra targets: pace, distance and unique slugs", () => {
    const pace = (slug: string) => raceTargetPlan(raceTargetBySlug(slug)!).averagePace;
    expect(pace("5-km-18-min")).toBe("3:36");
    expect(pace("5-km-26-min")).toBe("5:12");
    expect(pace("5-km-32-min")).toBe("6:24");
    expect(pace("10-km-35-min")).toBe("3:30");
    expect(pace("10-km-42-min")).toBe("4:12");
    expect(pace("10-km-52-min")).toBe("5:12");
    expect(pace("polmaraton-1-42")).toBe("4:50");
    expect(pace("polmaraton-1-47")).toBe("5:04");
    expect(pace("polmaraton-2-20")).toBe("6:38");
    expect(pace("maraton-3-35")).toBe("5:06");
    expect(pace("maraton-3-50")).toBe("5:27");
    expect(pace("maraton-4-10")).toBe("5:55");
    expect(pace("maraton-4-45")).toBe("6:45");
    expect(raceTargetBySlug("5-km-18-min")!.distanceKm).toBe(5);
  });

  it("nowe cele półmaratonu: 1:25, 2:10, 2:30", () => {
    const pace = (slug: string) => raceTargetPlan(raceTargetBySlug(slug)!).averagePace;
    expect(pace("polmaraton-1-25")).toBe("4:02");
    expect(pace("polmaraton-2-10")).toBe("6:10");
    expect(pace("polmaraton-2-30")).toBe("7:07");
  });

  it("cele z #1175: średnie tempo i unikalne adresy", () => {
    const pace = (slug: string) => raceTargetPlan(raceTargetBySlug(slug)!).averagePace;
    expect(pace("polmaraton-1-40")).toBe("4:44");
    expect(pace("polmaraton-1-35")).toBe("4:30");
    expect(pace("polmaraton-1-30")).toBe("4:16");
    expect(pace("maraton-3-15")).toBe("4:37");
    expect(pace("maraton-3-00")).toBe("4:16");
    expect(pace("maraton-5-00")).toBe("7:07");
  });

  it("cele półmaraton 1:55 / 2:05 i maraton 3:20 / 4:15: średnie tempo", () => {
    const pace = (slug: string) => raceTargetPlan(raceTargetBySlug(slug)!).averagePace;
    expect(pace("polmaraton-1-55")).toBe("5:27");
    expect(pace("polmaraton-2-05")).toBe("5:55");
    expect(pace("maraton-3-20")).toBe("4:44");
    expect(pace("maraton-4-15")).toBe("6:03");
  });

  it.each(RACE_TARGETS.map((r) => [r.slug, r] as const))("%s: meta = cel, odcinki co stepKm, brak „:60”", (_s, target) => {
    const plan = raceTargetPlan(target);
    for (const table of [plan.even, plan.negative]) {
      const last = table.at(-1)!;
      expect(last.isFinish).toBe(true);
      expect(last.distanceKm).toBeCloseTo(target.distanceKm, 6);
      expect(last.elapsedSeconds).toBeCloseTo(target.targetSeconds, 6);
      expect(last.elapsed).toBe(target.label);
      expect(table[0]!.distanceKm).toBe(target.stepKm);
      for (const r of table) {
        expect(r.elapsed).not.toMatch(/:60/);
        expect(r.pace).not.toMatch(/:60/);
      }
      const elapsed = table.map((r) => r.elapsedSeconds);
      expect([...elapsed].sort((a, b) => a - b)).toEqual(elapsed);
    }
  });

  it("5 i 10 km: tempo 6:00, 5:36, 7:00, 5:30, 6:00 i międzyczasy co 1 km", () => {
    const pace = (slug: string) => raceTargetPlan(raceTargetBySlug(slug)!).averagePace;
    expect(pace("5-km-30-min")).toBe("6:00");
    expect(pace("5-km-28-min")).toBe("5:36");
    expect(pace("5-km-35-min")).toBe("7:00");
    expect(pace("10-km-55-min")).toBe("5:30");
    expect(pace("10-km-60-min")).toBe("6:00");
    const plan = raceTargetPlan(raceTargetBySlug("10-km-55-min")!);
    expect(plan.even).toHaveLength(10);
    expect(plan.even[4]!.elapsed).toBe("27:30");
    expect(raceTargetPlan(raceTargetBySlug("5-km-28-min")!).even[1]!.elapsed).toBe("11:12");
    expect(raceTargetBySlug("polmaraton-2-00")!.stepKm).toBe(5);
  });

  it("negative split: pierwsza połowa wolniejsza, druga szybsza niż średnia", () => {
    const plan = raceTargetPlan(raceTargetBySlug("polmaraton-1-50")!);
    const firstPace = plan.negative[0]!.elapsedSeconds / plan.negative[0]!.distanceKm;
    expect(firstPace).toBeGreaterThan(plan.averagePaceSeconds);
  });
});

describe("15 km and 20 km goals", () => {
  it("average paces, 5 km splits and hub links", () => {
    const plan = (slug: string) => raceTargetPlan(raceTargetBySlug(slug)!);
    expect(plan("15-km-75-min").averagePace).toBe("5:00");
    expect(plan("15-km-80-min").averagePace).toBe("5:20");
    expect(plan("15-km-90-min").averagePace).toBe("6:00");
    expect(plan("20-km-100-min").averagePace).toBe("5:00");
    expect(plan("20-km-110-min").averagePace).toBe("5:30");
    expect(plan("20-km-120-min").averagePace).toBe("6:00");
    const even = plan("20-km-110-min").even;
    expect(even.map((r) => r.elapsed)).toEqual(["27:30", "55:00", "1:22:30", "1:50:00"]);
    expect(even.at(-1)).toMatchObject({ distanceKm: 20, isFinish: true });
    for (const key of ["15k", "20k"] as const) {
      const def = TEMPO_HUB_DISTANCES.find((d) => d.key === key)!;
      expect(tempoHubRows(def).some((r) => r.slug !== null)).toBe(true);
    }
  });

  it("slugs stay unique", () => {
    expect(new Set(RACE_TARGETS.map((r) => r.slug)).size).toBe(RACE_TARGETS.length);
  });
});

describe("tempoHubRows", () => {
  it("maraton 4:00:00 = 5:41/km, ok. 10,5 km/h, z linkiem do strony celu", () => {
    const rows = tempoHubRows(TEMPO_HUB_DISTANCES[0]!);
    const row = rows.find((r) => r.time === "4:00:00");
    expect(row).toMatchObject({ pace: "5:41", speedKmh: 10.5, slug: "maraton-4-00" });
    expect(rows[0]!.time).toBe("2:45:00");
    expect(rows.at(-1)!.time).toBe("6:00:00");
    expect(rows).toHaveLength(40);
  });

  it("żadne tempo nie kończy się „:60”, a czasy rosną", () => {
    for (const def of TEMPO_HUB_DISTANCES) {
      const rows = tempoHubRows(def);
      expect(rows.length).toBeGreaterThan(2);
      for (const r of rows) expect(r.pace).not.toMatch(/:60$/);
      expect(rows.map((r) => r.targetSeconds)).toEqual([...rows.map((r) => r.targetSeconds)].sort((a, b) => a - b));
    }
  });

  it("cele z #1246: tempo i międzyczasy", () => {
    const plan = (slug: string) => raceTargetPlan(raceTargetBySlug(slug)!);
    expect(plan("5-km-25-min").averagePace).toBe("5:00");
    expect(plan("5-km-20-min").averagePace).toBe("4:00");
    expect(plan("10-km-50-min").averagePace).toBe("5:00");
    expect(plan("10-km-45-min").averagePace).toBe("4:30");
    expect(plan("10-km-65-min").averagePace).toBe("6:30");
    expect(plan("5-km-25-min").even[1]!.elapsed).toBe("10:00");
    expect(plan("10-km-45-min").even[4]!.elapsed).toBe("22:30");
    expect(plan("10-km-65-min").even[4]!.elapsed).toBe("32:30");
  });

  it("cele z #1246 (kolejne): 10 km 40 / 70 min i 5 km 40 min", () => {
    const plan = (slug: string) => raceTargetPlan(raceTargetBySlug(slug)!);
    expect(plan("10-km-40-min").averagePace).toBe("4:00");
    expect(plan("10-km-70-min").averagePace).toBe("7:00");
    expect(plan("5-km-40-min").averagePace).toBe("8:00");
    expect(plan("10-km-40-min").even[4]!.elapsed).toBe("20:00");
    expect(plan("10-km-70-min").even[4]!.elapsed).toBe("35:00");
    expect(plan("5-km-40-min").even[1]!.elapsed).toBe("16:00");
  });

  it("cele: maraton 3:10 / 3:25 / 3:40", () => {
    const plan = (slug: string) => raceTargetPlan(raceTargetBySlug(slug)!);
    expect(plan("maraton-3-10").averagePace).toBe("4:30");
    expect(plan("maraton-3-25").averagePace).toBe("4:52");
    expect(plan("maraton-3-40").averagePace).toBe("5:13");
  });

  it("cele: 5 km 45 / 22 min i 10 km 75 min", () => {
    const plan = (slug: string) => raceTargetPlan(raceTargetBySlug(slug)!);
    expect(plan("5-km-45-min").averagePace).toBe("9:00");
    expect(plan("5-km-22-min").averagePace).toBe("4:24");
    expect(plan("10-km-75-min").averagePace).toBe("7:30");
    expect(plan("10-km-75-min").even[4]!.elapsed).toBe("37:30");
    expect(plan("5-km-45-min").even[1]!.elapsed).toBe("18:00");
  });
});

describe("raceTargetFaqValues", () => {
  it("computes pace, speed and even-pace split times from the target", () => {
    const v = raceTargetFaqValues(raceTargetBySlug("polmaraton-2-00")!);
    expect(v).toMatchObject({ pace: "5:41", speed: "10,5", t5: "28:26" });
    const tenK = raceTargetFaqValues(RACE_TARGETS.find((r) => r.distance === "10k" && r.targetSeconds === 3000)!);
    expect(tenK).toMatchObject({ pace: "5:00", speed: "12,0", t2: "10:00", t4: "20:00", t5: "25:00", t8: "40:00", tHalf: "25:00" });
  });

  it("every value is a non-empty string for every target", () => {
    for (const r of RACE_TARGETS) for (const [k, val] of Object.entries(raceTargetFaqValues(r))) expect(val, `${r.slug}.${k}`).toMatch(/^\d+([:,]\d+)*$/);
  });
});

describe("batch of 9 more goals (gaps in the grid)", () => {
  const plan = (slug: string) => raceTargetPlan(raceTargetBySlug(slug)!);
  it("average pace is correct", () => {
    expect(plan("maraton-5-30").averagePace).toBe("7:49");
    expect(plan("maraton-6-00").averagePace).toBe("8:32");
    expect(plan("maraton-2-45").averagePace).toBe("3:55");
    expect(plan("polmaraton-1-15").averagePace).toBe("3:33");
    expect(plan("polmaraton-2-45").averagePace).toBe("7:49");
    expect(plan("10-km-80-min").averagePace).toBe("8:00");
    expect(plan("10-km-38-min").averagePace).toBe("3:48");
    expect(plan("5-km-19-min").averagePace).toBe("3:48");
    expect(plan("5-km-50-min").averagePace).toBe("10:00");
  });
  it("the hub links each new goal in its distance table", () => {
    const linked = new Set(TEMPO_HUB_DISTANCES.flatMap((d) => tempoHubRows(d)).map((r) => r.slug));
    for (const slug of ["maraton-5-30", "maraton-6-00", "maraton-2-45", "polmaraton-1-15", "polmaraton-2-45", "10-km-80-min", "5-km-50-min"]) {
      expect(linked.has(slug), slug).toBe(true);
    }
  });
});

describe("goal pages for 4, 6, 7, 8, 12, 25 km and 10 miles", () => {
  const pace = (slug: string) => raceTargetPlan(raceTargetBySlug(slug)!).averagePace;

  it("computes the average pace", () => {
    expect(pace("4-km-20-min")).toBe("5:00");
    expect(pace("6-km-36-min")).toBe("6:00");
    expect(pace("7-km-49-min")).toBe("7:00");
    expect(pace("8-km-48-min")).toBe("6:00");
    expect(pace("12-km-60-min")).toBe("5:00");
    expect(pace("25-km-150-min")).toBe("6:00");
    expect(pace("10-mil-80-min")).toBe("4:58");
  });

  it("10 miles = 16.09 km, split every 5 km; shorter ones every km", () => {
    const mile = raceTargetBySlug("10-mil-100-min")!;
    expect(mile.distanceKm).toBeCloseTo(16.09344, 5);
    expect(mile.stepKm).toBe(5);
    expect(raceTargetBySlug("25-km-125-min")!.stepKm).toBe(5);
    expect(raceTargetBySlug("8-km-40-min")!.stepKm).toBe(1);
    expect(raceTargetBySlug("12-km-72-min")!.stepKm).toBe(1);
  });

  it("each new distance has 3 goals, and no distance+time pair repeats", () => {
    for (const d of ["4k", "6k", "7k", "8k", "12k", "25k", "10mi"]) expect(RACE_TARGETS.filter((r) => r.distance === d)).toHaveLength(3);
    const pairs = RACE_TARGETS.map((r) => `${r.distance}:${r.targetSeconds}`);
    expect(new Set(pairs).size).toBe(pairs.length);
  });

  it("last row of the plan is the finish at the target time", () => {
    for (const slug of ["4-km-24-min", "10-mil-120-min", "25-km-175-min"]) {
      const plan = raceTargetPlan(raceTargetBySlug(slug)!);
      const last = plan.even[plan.even.length - 1]!;
      expect(last.isFinish).toBe(true);
      expect(last.elapsedSeconds).toBe(plan.target.targetSeconds);
    }
  });
});

describe("goal pages for 3 km and 30 km", () => {
  const plan = (slug: string) => raceTargetPlan(raceTargetBySlug(slug)!);

  it("computes the average pace without a 4:60 rounding", () => {
    expect(plan("3-km-15-min").averagePace).toBe("5:00");
    expect(plan("3-km-18-min").averagePace).toBe("6:00");
    expect(plan("3-km-21-min").averagePace).toBe("7:00");
    expect(plan("30-km-150-min").averagePace).toBe("5:00");
    expect(plan("30-km-180-min").averagePace).toBe("6:00");
    expect(plan("30-km-210-min").averagePace).toBe("7:00");
    for (const r of RACE_TARGETS.filter((x) => x.distance === "3k" || x.distance === "30k")) {
      for (const row of [...plan(r.slug).even, ...plan(r.slug).negative]) expect(row.pace).not.toMatch(/:60$/);
    }
  });

  it("splits every km on 3 km and every 5 km on 30 km, ending at the target time", () => {
    const short = plan("3-km-18-min");
    expect(short.target.stepKm).toBe(1);
    expect(short.even.map((r) => r.distanceKm)).toEqual([1, 2, 3]);
    expect(short.even[1]!.elapsed).toBe("12:00");
    const long = plan("30-km-180-min");
    expect(long.target.stepKm).toBe(5);
    expect(long.even.map((r) => r.distanceKm)).toEqual([5, 10, 15, 20, 25, 30]);
    expect(long.even[2]!.elapsed).toBe("1:30:00");
    for (const p of [short, long]) {
      expect(p.even[p.even.length - 1]!.elapsedSeconds).toBe(p.target.targetSeconds);
      expect(p.negative[p.negative.length - 1]!.elapsedSeconds).toBe(p.target.targetSeconds);
    }
  });

  it("each distance has 3 goals", () => {
    expect(RACE_TARGETS.filter((r) => r.distance === "3k")).toHaveLength(3);
    expect(RACE_TARGETS.filter((r) => r.distance === "30k")).toHaveLength(3);
  });

  it("5 km goals for 21, 23, 29, 33 and 34 minutes: pace, distance and final split", () => {
    const expected: Record<number, string> = { 21: "4:12", 23: "4:36", 29: "5:48", 33: "6:36", 34: "6:48" };
    for (const [m, pace] of Object.entries(expected)) {
      const target = raceTargetBySlug(`5-km-${m}-min`)!;
      expect(target.distanceKm).toBe(5);
      expect(target.stepKm).toBe(1);
      const plan = raceTargetPlan(target);
      expect(plan.averagePace).toBe(pace);
      expect(plan.even).toHaveLength(5);
      expect(plan.even[4]!.elapsedSeconds).toBe(Number(m) * 60);
    }
  });

  it("10 km goals for every minute from 30 to 39: pace, distance and final split", () => {
    const expected: Record<number, string> = { 30: "3:00", 31: "3:06", 32: "3:12", 33: "3:18", 34: "3:24", 36: "3:36", 37: "3:42", 39: "3:54" };
    for (const [m, pace] of Object.entries(expected)) {
      const target = raceTargetBySlug(`10-km-${m}-min`)!;
      expect(target.distanceKm).toBe(10);
      expect(target.stepKm).toBe(1);
      const plan = raceTargetPlan(target);
      expect(plan.averagePace).toBe(pace);
      expect(plan.even).toHaveLength(10);
      expect(plan.even[9]!.elapsedSeconds).toBe(Number(m) * 60);
    }
  });
});

describe("dense 5 km and 10 km goals and new polmaraton goals", () => {
  const cases: [string, string][] = [
    ["5-km-31-min", "6:12"],
    ["5-km-36-min", "7:12"],
    ["5-km-37-min", "7:24"],
    ["5-km-38-min", "7:36"],
    ["5-km-42-min", "8:24"],
    ["10-km-53-min", "5:18"],
    ["10-km-54-min", "5:24"],
    ["10-km-56-min", "5:36"],
    ["10-km-57-min", "5:42"],
    ["10-km-59-min", "5:54"],
    ["polmaraton-1-27", "4:07"],
    ["polmaraton-1-32", "4:22"],
    ["polmaraton-1-37", "4:36"],
    ["polmaraton-1-57", "5:33"],
    ["polmaraton-2-25", "6:52"],
    ["polmaraton-2-35", "7:21"],
    ["polmaraton-2-40", "7:35"],
  ];
  it.each(cases)("%s has average pace %s and a finite split table", (slug, pace) => {
    const target = raceTargetBySlug(slug);
    expect(target).toBeDefined();
    const plan = raceTargetPlan(target!);
    expect(plan.averagePace).toBe(pace);
    expect(plan.averagePace).not.toMatch(/:60$/);
    expect(plan.even.length).toBeGreaterThan(0);
    expect(plan.even.at(-1)?.elapsedSeconds).toBeCloseTo(target!.targetSeconds, 6);
    for (const r of [...plan.even, ...plan.negative]) expect(Number.isFinite(r.elapsedSeconds)).toBe(true);
  });
});

describe("new maraton goals", () => {
  it.each([
    ["maraton-3-05", "4:23"],
    ["maraton-3-55", "5:34"],
    ["maraton-4-05", "5:48"],
    ["maraton-4-20", "6:10"],
    ["maraton-4-25", "6:17"],
    ["maraton-4-35", "6:31"],
    ["maraton-4-40", "6:38"],
    ["maraton-4-50", "6:52"],
  ] as [string, string][])("%s has average pace %s and a finite split table", (slug, pace) => {
    const target = raceTargetBySlug(slug);
    expect(target).toBeDefined();
    const plan = raceTargetPlan(target!);
    expect(plan.averagePace).toBe(pace);
    expect(plan.averagePace).not.toMatch(/:60$/);
    expect(plan.even.at(-1)?.elapsedSeconds).toBeCloseTo(target!.targetSeconds, 6);
    for (const r of [...plan.even, ...plan.negative]) expect(Number.isFinite(r.elapsedSeconds)).toBe(true);
  });
});

describe("ultra targets (50 km, 100 km)", () => {
  const ultra = RACE_TARGETS.filter((r) => r.distance === "50k" || r.distance === "100k");

  it("has 3 targets on 50 km and 5 on 100 km, found by slug", () => {
    expect(ultra.filter((r) => r.distance === "50k")).toHaveLength(3);
    expect(ultra.filter((r) => r.distance === "100k")).toHaveLength(5);
    expect(raceTargetBySlug("100-km-12-h")?.targetSeconds).toBe(12 * 3600);
  });

  it("pace × distance equals the target and the tables step every 10 km", () => {
    for (const r of ultra) {
      const p = raceTargetPlan(r);
      expect(p.averagePaceSeconds * r.distanceKm).toBeCloseTo(r.targetSeconds, 6);
      expect(r.stepKm).toBe(10);
      expect(p.even).toHaveLength(r.distanceKm / 10);
      expect(p.even.at(-1)).toMatchObject({ distanceKm: r.distanceKm, isFinish: true, elapsedSeconds: r.targetSeconds });
      for (const row of [...p.even, ...p.negative]) expect(row.pace).not.toMatch(/:60$/);
    }
  });

  it("average paces: 50 km in 6 h = 7:12, 100 km in 24 h = 14:24", () => {
    expect(raceTargetPlan(raceTargetBySlug("50-km-6-h")!).averagePace).toBe("7:12");
    expect(raceTargetPlan(raceTargetBySlug("100-km-24-h")!).averagePace).toBe("14:24");
  });
});
