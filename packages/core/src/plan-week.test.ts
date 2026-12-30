import { describe, expect, it } from "vitest";
import { generateBlock } from "./generator";
import {
  dayHrLimit,
  estimateDayDurationS,
  estimateWorkKm,
  formatWorkKm,
  parseWorkKm,
  planWeekViolations,
  type StoredPlanDay,
  unitMainZone,
  usualWeeklyKm,
  weekNumbers,
} from "./plan-week";
import { zonePace } from "./paces";
import { hrZonesFromHrmax } from "./zones";

describe("zapis km pracy", () => {
  it("format i odczyt to odwrotności", () => {
    const work = { Q: 8, R: 0.6, THM: 10.5 };
    const text = formatWorkKm(work);
    expect(text).toBe("Q 8 km · THM 10,5 km · R 0,6 km");
    expect(parseWorkKm(text)).toEqual(work);
    expect(parseWorkKm(null)).toEqual({});
    expect(formatWorkKm({})).toBe("");
  });
});

describe("estimateWorkKm", () => {
  it("powtórzenia wg poziomu, ale w km dnia", () => {
    expect(estimateWorkKm("P4", 16, "C")).toEqual({ Q: 10 });
    expect(estimateWorkKm("P4", 16, "B")).toEqual({ Q: 8 }); // 5 × 0,75 ≈ 4
    expect(estimateWorkKm("P4", 9, "C")).toEqual({ Q: 4 }); // 9 − 4 km rozgrzewki = 5 km miejsca → 2×2 km + przerwa
    expect(estimateWorkKm("E1", 10, "C")).toEqual({});
    expect(estimateWorkKm("E5", 8, "B")).toEqual({ R: 0.6 });
    expect(estimateWorkKm(null, 8, "B")).toEqual({});
  });
});

describe("limit tętna dnia", () => {
  const zones = hrZonesFromHrmax(200);
  it("strefa główna jednostki", () => {
    expect(unitMainZone("E1")).toBe("E");
    expect(unitMainZone("D5")).toBe("L");
    expect(unitMainZone("P4")).toBe("Q");
    expect(unitMainZone("V1")).toBe("I");
    expect(unitMainZone("K3")).toBeNull();
  });
  it("górna granica strefy", () => {
    expect(dayHrLimit("E1", zones)).toBe(150);
    expect(dayHrLimit("P4", zones)).toBe(182);
    expect(dayHrLimit("P4", null)).toBeNull();
    expect(dayHrLimit("K3", zones)).toBeNull();
  });
});

describe("planWeekViolations", () => {
  const stored = (days: ReturnType<typeof generateBlock>["days"]): StoredPlanDay[] =>
    days.map((d) => ({ date: d.date, unit: d.unit ?? null, distanceKm: d.distanceKm, work: d.workKm, kind: d.kind, phase: d.phase }));

  it("wygenerowany tydzień nie ma naruszeń", () => {
    const block = generateBlock({
      race: { date: "2027-01-10", distanceKm: 10, name: "A", priority: "A" },
      today: "2026-11-02",
      level: "B",
      baseWeeklyKm: 40,
    });
    const week = (n: number) => stored(block.days.filter((d) => d.week === n));
    for (let n = 2; n <= block.weeks.length; n++) expect(planWeekViolations(week(n), week(n - 1), "B")).toEqual([]);
  });

  it("trzeci akcent i skok objętości", () => {
    const prev: StoredPlanDay[] = [{ date: "2026-11-02", unit: "E1", distanceKm: 30, work: {}, kind: "run" }];
    const cur: StoredPlanDay[] = [
      { date: "2026-11-09", unit: "P4", distanceKm: 12, work: { Q: 4 }, kind: "run" },
      { date: "2026-11-10", unit: "V1", distanceKm: 10, work: { I: 3 }, kind: "run" },
      { date: "2026-11-12", unit: "P1", distanceKm: 10, work: { Q: 3 }, kind: "run" },
      { date: "2026-11-15", unit: "E1", distanceKm: 18, work: {}, kind: "run" },
    ];
    const codes = planWeekViolations(cur, prev, "B").map((v) => v.code);
    expect(codes).toContain("TOO_MANY_QUALITY");
    expect(codes).toContain("VOLUME_JUMP");
  });
});

describe("weekNumbers", () => {
  it("plan bez pominiętych, wykonanie z dziennika", () => {
    const n = weekNumbers(
      [
        { date: "2026-11-02", distanceKm: 10, unit: "P4", kind: "run", status: "done" },
        { date: "2026-11-04", distanceKm: 8, unit: "E1", kind: "run", status: "skipped" },
        { date: "2026-11-05", distanceKm: 9, unit: "V1", kind: "run", status: "planned" },
        { date: "2026-11-08", distanceKm: 16, unit: "D1", kind: "run", status: "planned" },
      ],
      [{ date: "2026-11-05", distanceKm: 9.4 }],
    );
    expect(n).toEqual({ plannedKm: 35, doneKm: 9.4, sessions: 3, doneSessions: 2, quality: 2, longKm: 16 });
  });
});

describe("weekNumbers — hills", () => {
  it("hill repeats count as a hard session, easy hills do not", () => {
    const days = ["P3", "G2", "G8", "D5"].map((unit, i) => ({ date: `2026-11-0${i + 2}`, distanceKm: 10, unit, kind: "run" as const, status: "planned" as const }));
    expect(weekNumbers(days, []).quality).toBe(2);
  });
});

describe("usualWeeklyKm", () => {
  const run = (date: string, distanceKm: number) => ({ date, distanceKm });
  it("mean of the last four full weeks; this week does not count", () => {
    const done = [run("2026-11-02", 30), run("2026-11-10", 20), run("2026-11-15", 20), run("2026-11-18", 44), run("2026-11-29", 46), run("2026-12-01", 90)];
    expect(usualWeeklyKm(done, "2026-12-02")).toBe(40);
  });
  it("starts at the first week with a run and counts a week off after it", () => {
    expect(usualWeeklyKm([run("2026-11-10", 30), run("2026-11-24", 30)], "2026-12-02")).toBe(20);
  });
  it("says nothing with one week or none", () => {
    expect(usualWeeklyKm([run("2026-11-24", 30)], "2026-12-02")).toBeNull();
    expect(usualWeeklyKm([], "2026-12-02")).toBeNull();
  });
});

describe("formatowanie", () => {
  it("km i przedział tempa bez „4:60”", async () => {
    const { formatKm, formatPaceRange } = await import("./plan-week");
    expect(formatKm(14)).toBe("14");
    expect(formatKm(21.0975)).toBe("21,1");
    expect(formatPaceRange({ fast: 245.2, slow: 251.9 })).toBe("4:05–4:12");
    expect(formatPaceRange({ fast: 239.6, slow: 239.8 })).toBe("4:00");
    expect(formatPaceRange({ fast: 299.6, slow: 300.2 })).toBe("5:00");
    const { formatTimeRange } = await import("./plan-week");
    expect(formatTimeRange({ fast: 2565, slow: 2565.3 })).toBe("42:45");
    expect(formatTimeRange({ fast: 2499, slow: 2513 })).toBe("41:39–41:53");
  });
});

describe("estimateDayDurationS", () => {
  const t10k = 245; // 40:50 na 10 km
  const mid = (zone: "E" | "L" | "Q") => {
    const p = zonePace(t10k, zone);
    return (p.fast + p.slow) / 2;
  };

  it("spokojny bieg: cały dystans w tempie E", () => {
    expect(estimateDayDurationS(8, {}, t10k, "E1")).toBe(Math.round(8 * mid("E")));
  });

  it("akcent: praca w swojej strefie, reszta w E", () => {
    const expected = Math.round(6 * mid("Q") + 6 * mid("E"));
    expect(estimateDayDurationS(12, { Q: 6 }, t10k, "P1")).toBe(expected);
    // akcent jest szybszy niż ten sam dystans w całości spokojnie
    expect(expected).toBeLessThan(estimateDayDurationS(12, {}, t10k, "E1")!);
  });

  it("długie wybieganie liczy tempo L", () => {
    expect(estimateDayDurationS(24, {}, t10k, "D1")).toBe(Math.round(24 * mid("L")));
  });

  it("bez T10K albo dystansu nie zgaduje", () => {
    expect(estimateDayDurationS(10, {}, null, "E1")).toBeNull();
    expect(estimateDayDurationS(0, {}, t10k, "E1")).toBeNull();
  });

  it("praca dłuższa niż dystans dnia nie daje ujemnej reszty", () => {
    expect(estimateDayDurationS(5, { Q: 8 }, t10k, "P1")).toBe(Math.round(8 * mid("Q")));
  });
});

describe("days with their own paces", () => {
  const zones = [1, 2, 3, 4, 5].map((z) => ({ zone: z, low: 90 + z * 15, high: 105 + z * 15 })) as unknown as Parameters<typeof dayHrLimit>[1];
  it("a long run with race-pace parts has no single heart-rate limit; an easy one keeps it", () => {
    expect(dayHrLimit("D6", zones, "THM 9 km @4:16 · L @5:13–5:56")).toBeNull();
    expect(dayHrLimit("D1", zones, "L @5:13–5:56")).toBe(dayHrLimit("D1", zones));
  });

  it("the time comes from the saved paces, also without a profile", () => {
    const paces = { L: { fast: 300, slow: 360 }, THM: { fast: 250, slow: 250 } };
    expect(estimateDayDurationS(20, { THM: 5 }, null, "D6", paces)).toBeCloseTo(15 * 330 + 5 * 250, -1);
    expect(estimateDayDurationS(20, { THM: 5 }, null, "D6")).toBeNull();
  });
});
