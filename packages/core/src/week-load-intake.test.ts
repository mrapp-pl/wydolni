import { describe, expect, it } from "vitest";
import { addDays } from "./calendar";
import { weekLoadIntakeLine, weekLoadVsIntake } from "./week-load-intake";
import { weekTableCsv, weekTableCsvName, type WeekLoadRow } from "./week-load-intake";

const TODAY = "2026-12-09"; // Wednesday; week starts 2026-12-07

describe("weekLoadVsIntake (#1855)", () => {
  it("returns 8 weeks oldest first, ending with the current (partial) week", () => {
    const rows = weekLoadVsIntake([], [{ date: TODAY, distanceKm: 5, durationS: 1800 }], TODAY);
    expect(rows).toHaveLength(8);
    expect(rows[7]!.weekStart).toBe("2026-12-07");
    expect(rows[7]!.current).toBe(true);
    expect(rows[7]!.partial).toBe(true);
    expect(rows[0]!.weekStart).toBe("2026-10-19");
    expect(rows[0]!.current).toBe(false);
  });

  it("is empty without any data", () => {
    expect(weekLoadVsIntake([], [], TODAY)).toEqual([]);
  });

  it("sums km and minutes per week", () => {
    const rows = weekLoadVsIntake(
      [],
      [
        { date: "2026-12-01", distanceKm: 10.04, durationS: 3000 },
        { date: "2026-12-06", distanceKm: 5, durationS: 1530 },
        { date: "2026-12-07", distanceKm: 8, durationS: 2400 },
      ],
      TODAY,
    );
    expect(rows[6]).toMatchObject({ runKm: 15, runMinutes: 76 });
    expect(rows[7]).toMatchObject({ runKm: 8, runMinutes: 40 });
  });

  it("shows average intake only from 3 logged days and never counts empty days as 0", () => {
    const week = "2026-11-30";
    const two = [0, 1].map((i) => ({ day: addDays(week, i), intakeKcal: 2000 }));
    expect(weekLoadVsIntake(two, [{ date: week, distanceKm: 1, durationS: 60 }], TODAY)[6]!.avgKcal).toBeNull();
    const three = [0, 1, 2, 3].map((i) => ({ day: addDays(week, i), intakeKcal: i === 3 ? null : 2000 + i * 100 }));
    const row = weekLoadVsIntake(three, [], TODAY)[6]!;
    expect(row.avgKcal).toBe(2100);
    expect(row.kcalDays).toBe(3);
    expect(row.partial).toBe(true);
  });

  it("marks a fully logged past week as not partial", () => {
    const week = "2026-11-30";
    const days = Array.from({ length: 6 }, (_, i) => ({ day: addDays(week, i), intakeKcal: 2200 }));
    expect(weekLoadVsIntake(days, [], TODAY)[6]!.partial).toBe(false);
  });

  it("gives the weight-trend change between week ends, null without a prior trend point", () => {
    const days = [
      { day: "2026-11-25", weightKg: 80 },
      { day: "2026-12-05", weightKg: 79 },
    ];
    const rows = weekLoadVsIntake(days, [], TODAY);
    expect(rows[6]!.weightTrendDeltaKg).toBeLessThan(0);
    expect(rows[0]!.weightTrendDeltaKg).toBeNull();
  });

  it("ignores non-finite values", () => {
    const rows = weekLoadVsIntake([{ day: "2026-12-01", intakeKcal: Number.NaN }], [{ date: "2026-12-01", distanceKm: Number.NaN, durationS: 600 }], TODAY);
    expect(rows).toEqual([]);
  });
});

describe("weekLoadIntakeLine (#1893)", () => {
  const day = (d: string, kcal: number) => ({ day: d, intakeKcal: kcal } as never);
  const mon = "2026-11-30"; // last finished week, TODAY = Wed 2026-12-09
  const intake = [0, 1, 2, 3].map((i) => day(addDays(mon, i), 2000));
  const run = { date: addDays(mon, 1), distanceKm: 10, durationS: 3600 };

  it("summarises the last finished week when it has both running and intake", () => {
    const line = weekLoadIntakeLine(weekLoadVsIntake(intake, [run], TODAY));
    expect(line).toEqual({ weekStart: mon, runKm: 10, runMinutes: 60, avgKcal: 2000, kcalDays: 4 });
  });

  it("is null without running, with too few intake days, or without data", () => {
    expect(weekLoadIntakeLine(weekLoadVsIntake(intake, [], TODAY))).toBeNull();
    expect(weekLoadIntakeLine(weekLoadVsIntake(intake.slice(0, 2), [run], TODAY))).toBeNull();
    expect(weekLoadIntakeLine(weekLoadVsIntake([], [], TODAY))).toBeNull();
  });

  it("ignores the current partial week", () => {
    const cur = [0, 1, 2].map((i) => day(addDays("2026-12-07", i), 2000));
    const r = { date: "2026-12-08", distanceKm: 5, durationS: 1800 };
    expect(weekLoadIntakeLine(weekLoadVsIntake(cur, [r], TODAY))).toBeNull();
  });
});

describe("weekTableCsv (#2178)", () => {
  const row = (over: Partial<WeekLoadRow>): WeekLoadRow => ({
    weekStart: "2026-11-30", runKm: 32.46, runMinutes: 181, avgKcal: 2412.6, kcalDays: 6, weightTrendDeltaKg: -0.3, partial: false, current: false, ...over,
  });
  const lines = (csv: string) => csv.replace(/^﻿/, "").split("\r\n").filter(Boolean);

  it("header, decimal commas, signed trend, empty cells for missing values, partial marker, oldest first", () => {
    const csv = weekTableCsv([
      row({ weekStart: "2026-12-07", runKm: 0, runMinutes: 0, avgKcal: null, kcalDays: 2, weightTrendDeltaKg: null, partial: true, current: true }),
      row({}),
      row({ weekStart: "2026-11-23", weightTrendDeltaKg: 0.25 }),
    ]);
    expect(csv.startsWith("﻿")).toBe(true);
    expect(lines(csv)).toEqual([
      "tydzień od;bieganie (km);bieganie (min);śr. kcal;dni z zapisanym jedzeniem;trend wagi (kg);tydzień niepełny",
      "2026-11-23;32,5;181;2413;6;+0,3;",
      "2026-11-30;32,5;181;2413;6;-0,3;",
      "2026-12-07;0,0;0;;2;;tak",
    ]);
  });

  it("only the header for no rows; file name", () => {
    expect(lines(weekTableCsv([]))).toHaveLength(1);
    expect(weekTableCsvName("2026-12-16")).toBe("wydolni-8-tygodni-2026-12-16.csv");
  });
});
