import { describe, expect, it } from "vitest";
import {
  type PlannedSession,
  type WeekKind,
  type WeekPlan,
  scaleReps,
  trainingLevel,
  validateBlock,
  validateWeek,
  weekVolumeKm,
} from "./rules";

const codes = (violations: { code: string }[]) => violations.map((v) => v.code);

/** Poprawny tydzień 70 km: próg, VO₂max, długi i easy. */
const goodWeek = (): WeekPlan => ({
  sessions: [
    { date: "2026-11-03", unit: "P1", distanceKm: 14, workKm: { Q: 6 } },
    { date: "2026-11-04", unit: "E1", distanceKm: 8 },
    { date: "2026-11-05", unit: "V1", distanceKm: 13, workKm: { I: 5 } },
    { date: "2026-11-06", unit: "E1", distanceKm: 8 },
    { date: "2026-11-07", unit: "E5", distanceKm: 7, workKm: { R: 0.6 } },
    { date: "2026-11-08", unit: "D1", distanceKm: 20, durationMin: 110 },
  ],
});

/** Tydzień o zadanej objętości: jednostki po 10 km + reszta easy. */
const week = (km: number, units: string[] = [], kind?: WeekKind): WeekPlan => {
  const sessions: PlannedSession[] = units.map((unit, i) => ({ date: `2026-11-0${i + 1}`, unit, distanceKm: 10 }));
  sessions.push({ date: "2026-11-09", unit: "E1", distanceKm: km - 10 * units.length });
  return kind ? { kind, sessions } : { sessions };
};

describe("trainingLevel i scaleReps", () => {
  it("poziomy A/B/C", () => {
    expect(trainingLevel({ monthsRunning: 3, weeklyKm: 40 })).toBe("A");
    expect(trainingLevel({ monthsRunning: 36, weeklyKm: 20 })).toBe("A");
    expect(trainingLevel({ monthsRunning: 12, weeklyKm: 40 })).toBe("B");
    expect(trainingLevel({ monthsRunning: 36, weeklyKm: 45 })).toBe("B");
    expect(trainingLevel({ monthsRunning: 36, weeklyKm: 60 })).toBe("C");
  });

  it("skalowanie powtórzeń × 0,5 / 0,75 / 1,0", () => {
    expect(scaleReps(10, "A")).toBe(5);
    expect(scaleReps(10, "B")).toBe(8);
    expect(scaleReps(10, "C")).toBe(10);
    expect(scaleReps(1, "A")).toBe(1);
  });
});

describe("validateWeek", () => {
  it("poprawny tydzień nie ma naruszeń", () => {
    expect(weekVolumeKm(goodWeek())).toBe(70);
    expect(validateWeek(goodWeek())).toEqual([]);
  });

  it("trzeci akcent", () => {
    const w = goodWeek();
    w.sessions[1] = { date: "2026-11-04", unit: "P8", distanceKm: 8, workKm: {} };
    expect(codes(validateWeek(w))).toContain("TOO_MANY_QUALITY");
  });

  it("długi z wstawką nie jest trzecim akcentem", () => {
    const w = goodWeek();
    w.sessions[5] = { date: "2026-11-08", unit: "D4", distanceKm: 20, workKm: { Q: 3 } };
    expect(codes(validateWeek(w))).not.toContain("TOO_MANY_QUALITY");
  });

  it("tydzień regeneracyjny: jeden akcent", () => {
    const w = { ...goodWeek(), kind: "recovery" as const };
    const v = validateWeek(w);
    expect(codes(v)).toContain("TOO_MANY_QUALITY");
    expect(v[0]?.message).toMatch(/regeneracyjny/);
  });

  it("VO₂max z tempem specyficznym i dwa VO₂max", () => {
    const w = goodWeek();
    w.sessions[0] = { date: "2026-11-03", unit: "S1", distanceKm: 14, workKm: { T10K: 6 } };
    expect(codes(validateWeek(w))).toContain("VO2_WITH_SPECIFIC");
    w.sessions[0] = { date: "2026-11-03", unit: "V2", distanceKm: 12, workKm: { I: 4.8 } };
    expect(codes(validateWeek(w))).toContain("VO2_MORE_THAN_ONCE");
  });

  it("80/20: intensywność powyżej 20%", () => {
    const w = goodWeek();
    w.sessions[5] = { date: "2026-11-08", unit: "D7", distanceKm: 20, workKm: { THM: 12 } };
    expect(codes(validateWeek(w))).toContain("INTENSITY_OVER_20");
  });

  it("limit sesji: VO₂max maks. 8% tygodnia", () => {
    const w = goodWeek();
    w.sessions[2] = { date: "2026-11-05", unit: "V1", distanceKm: 13, workKm: { I: 7 } };
    const v = validateWeek(w).find((x) => x.code === "SESSION_LIMIT");
    expect(v).toMatchObject({ severity: "warning", unit: "V1", date: "2026-11-05" });
  });

  it("długi > 30% tygodnia lub > 2,5 h", () => {
    const w = goodWeek();
    w.sessions[5] = { date: "2026-11-08", unit: "D1", distanceKm: 20, durationMin: 160 };
    expect(codes(validateWeek(w))).toContain("LONG_TOO_LONG");
    const w2 = week(40, ["D2"]);
    w2.sessions[0]!.distanceKm = 22;
    w2.sessions[1]!.distanceKm = 18;
    expect(codes(validateWeek(w2))).toContain("LONG_TOO_LONG");
  });

  it("jednostka spoza poziomu", () => {
    expect(codes(validateWeek(goodWeek(), { level: "A" }))).toContain("UNIT_NOT_FOR_LEVEL");
    expect(codes(validateWeek(goodWeek(), { level: "C" }))).not.toContain("UNIT_NOT_FOR_LEVEL");
  });

  it("komunikaty po polsku", () => {
    const w = goodWeek();
    w.sessions[1] = { date: "2026-11-04", unit: "P8", distanceKm: 8 };
    expect(validateWeek(w)[0]?.message).toMatch(/akcent/);
  });
});

describe("validateBlock", () => {
  it("poprawny blok 3 + 1", () => {
    const block = [week(50, ["P1"]), week(54, ["P4"]), week(58, ["P2"]), week(46, ["P3"], "recovery"), week(60, ["P1"])];
    expect(validateBlock(block)).toEqual([]);
  });

  it("+10% objętości", () => {
    const v = validateBlock([week(50), week(60)]);
    expect(v).toEqual([expect.objectContaining({ code: "VOLUME_JUMP", week: 2 })]);
  });

  it("po tygodniu regeneracyjnym porównujemy z ostatnim tygodniem budowania", () => {
    expect(codes(validateBlock([week(50), week(40, [], "recovery"), week(55)]))).toEqual([]);
  });

  it("co 4. tydzień regeneracyjny", () => {
    const v = validateBlock([week(50), week(50), week(50), week(50)]);
    expect(v).toEqual([expect.objectContaining({ code: "MISSING_RECOVERY_WEEK", week: 4 })]);
  });

  it("tydzień regeneracyjny bez −20%", () => {
    expect(codes(validateBlock([week(50), week(45, [], "recovery")]))).toEqual(["RECOVERY_NOT_REDUCED"]);
  });

  it("ta sama jednostka dwa tygodnie z rzędu (easy i zwykłe długie dozwolone)", () => {
    const v = validateBlock([week(50, ["P4", "D1"]), week(50, ["P4", "D1"])]);
    expect(v).toEqual([expect.objectContaining({ code: "SAME_UNIT_CONSECUTIVE", unit: "P4", week: 2 })]);
  });

  it("maks. 4–5 sesji tempa specyficznego w bloku", () => {
    const block = [week(50, ["S1"]), week(50, ["S2"]), week(50, ["S5"]), week(40, ["S1"], "recovery"), week(50, ["S2"]), week(50, ["S5"])];
    expect(codes(validateBlock(block))).toContain("SPECIFIC_TOO_MANY");
  });
});
