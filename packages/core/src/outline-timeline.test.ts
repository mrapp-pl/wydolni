import { describe, expect, it } from "vitest";
import { OUTLINE_MAX_BLOCKS, outlineTimeline, type OutlineBlock } from "./outline-timeline";

const warmup: OutlineBlock = { kind: "warmup", minutes: 15, paceSPerKm: 390 };
const main: OutlineBlock = { kind: "main", reps: 6, distanceM: 400, paceSPerKm: 270, restS: 90 };
const cooldown: OutlineBlock = { kind: "cooldown", minutes: 10 };

describe("outlineTimeline (#1271)", () => {
  it("sumy i godziny: rozgrzewka 15 min + 6×400 m (1:48, przerwa 1:30) + schłodzenie 10 min od 18:00", () => {
    const r = outlineTimeline([warmup, main, cooldown], "18:00")!;
    // część główna: 6 × 108 s + 5 × 90 s = 648 + 450 = 1098 s
    expect(r.rows.map((x) => [x.kind, x.start, x.end, x.durationS])).toEqual([
      ["warmup", "18:00", "18:15", 900],
      ["main", "18:15", "18:33", 1098],
      ["cooldown", "18:33", "18:43", 600],
    ]);
    expect(r.totalS).toBe(900 + 1098 + 600);
    expect(r.endTime).toBe("18:43");
    expect(r.endDayOffset).toBe(0);
  });

  it("dystans: z tempa i odcinków; blok bez tempa → distanceComplete = false, suma to dolna granica", () => {
    const r = outlineTimeline([warmup, main, cooldown], "18:00")!;
    expect(r.rows[0]!.distanceKm).toBeCloseTo(900 / 390, 6);
    expect(r.rows[1]!.distanceKm).toBe(2.4);
    expect(r.rows[2]!.distanceKm).toBeNull();
    expect(r.distanceComplete).toBe(false);
    expect(r.totalKm).toBeCloseTo(900 / 390 + 2.4, 6);
    const full = outlineTimeline([warmup, main, { kind: "cooldown", minutes: 10, paceSPerKm: 420 }], "18:00")!;
    expect(full.distanceComplete).toBe(true);
  });

  it("jeden odcinek nie ma przerwy po sobie; reps = 1 → czas = czas odcinka", () => {
    const r = outlineTimeline([{ kind: "main", reps: 1, distanceM: 1000, paceSPerKm: 300, restS: 600 }], "07:00")!;
    expect(r.totalS).toBe(300);
    expect(r.endTime).toBe("07:05");
  });

  it("przejście przez północ: znacznik dnia na wierszach i na końcu", () => {
    const r = outlineTimeline([{ kind: "warmup", minutes: 30 }, { kind: "cooldown", minutes: 30 }], "23:45")!;
    expect(r.rows[0]).toMatchObject({ start: "23:45", end: "00:15", startDayOffset: 0, endDayOffset: 1 });
    expect(r.rows[1]).toMatchObject({ start: "00:15", end: "00:45", startDayOffset: 1, endDayOffset: 1 });
    expect(r.endTime).toBe("00:45");
    expect(r.endDayOffset).toBe(1);
  });

  it("zaokrąglenia: czas odcinka w całych sekundach, godzina do minuty", () => {
    // 350 m w 4:17/km = 89,95 s → 90 s
    const r = outlineTimeline([{ kind: "main", reps: 3, distanceM: 350, paceSPerKm: 257, restS: 45 }], "09:00")!;
    expect(r.totalS).toBe(3 * 90 + 2 * 45);
    expect(Number.isInteger(r.totalS)).toBe(true);
    expect(r.endTime).toBe("09:06"); // 360 s
  });

  it("walidacja: zła godzina, pusta lista, za dużo bloków i wartości poza limitami → null", () => {
    expect(outlineTimeline([main], "25:00")).toBeNull();
    expect(outlineTimeline([main], "abc")).toBeNull();
    expect(outlineTimeline([], "18:00")).toBeNull();
    expect(outlineTimeline(Array(OUTLINE_MAX_BLOCKS + 1).fill(main), "18:00")).toBeNull();
    expect(outlineTimeline(Array(OUTLINE_MAX_BLOCKS).fill(main), "18:00")).not.toBeNull();
    expect(outlineTimeline([{ ...main, reps: 0 }], "18:00")).toBeNull();
    expect(outlineTimeline([{ ...main, reps: 2.5 }], "18:00")).toBeNull();
    expect(outlineTimeline([{ ...main, reps: 31 }], "18:00")).toBeNull();
    expect(outlineTimeline([{ ...main, distanceM: 10 }], "18:00")).toBeNull();
    expect(outlineTimeline([{ ...main, paceSPerKm: 60 }], "18:00")).toBeNull();
    expect(outlineTimeline([{ ...main, restS: -1 }], "18:00")).toBeNull();
    expect(outlineTimeline([{ ...main, restS: Number.NaN }], "18:00")).toBeNull();
    expect(outlineTimeline([{ kind: "warmup", minutes: 0 }], "18:00")).toBeNull();
    expect(outlineTimeline([{ kind: "warmup", minutes: 181 }], "18:00")).toBeNull();
    expect(outlineTimeline([{ kind: "warmup", minutes: 10, paceSPerKm: 1000 }], "18:00")).toBeNull();
    expect(outlineTimeline([{ kind: "x" } as unknown as OutlineBlock], "18:00")).toBeNull();
  });
});
