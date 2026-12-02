import { describe, expect, it } from "vitest";
import { WIND_RANGE, WIND_TABLE_PACES_S, WIND_TABLE_SPEEDS_MS, windPaceAdjust, windPaceTable } from "./wind-pace";
import { formatPace, parseDuration } from "./time";

describe("windPaceAdjust", () => {
  it("wiatr 0 → tempo bez zmian", () => {
    const r = windPaceAdjust(330, 0, 0)!;
    expect(r.changePct).toBe(0);
    expect(r.adjustedPaceSPerKm).toBeCloseTo(330, 3);
    expect(r.headwindMs).toBe(0);
  });

  it("wiatr czołowy 5 m/s zwalnia o kilka–kilkanaście procent", () => {
    const r = windPaceAdjust(330, 5, 0)!;
    expect(r.headwindMs).toBe(5);
    expect(r.changePct).toBeGreaterThan(5);
    expect(r.changePct).toBeLessThan(15);
    expect(r.adjustedPaceSPerKm).toBeGreaterThan(330);
  });

  it("wiatr w plecy przyspiesza, ale mniej niż czołowy spowalnia", () => {
    const head = windPaceAdjust(330, 5, 0)!;
    const tail = windPaceAdjust(330, 5, 180)!;
    expect(tail.headwindMs).toBe(-5);
    expect(tail.adjustedPaceSPerKm).toBeLessThan(330);
    expect(Math.abs(tail.changePct)).toBeLessThan(head.changePct);
  });

  it("wiatr boczny (90° i 270°) nie zmienia tempa", () => {
    for (const a of [90, 270]) {
      const r = windPaceAdjust(330, 12, a)!;
      expect(r.headwindMs).toBe(0);
      expect(r.changePct).toBe(0);
    }
  });

  it("monotoniczność: mocniejszy wiatr czołowy nigdy nie przyspiesza", () => {
    let prev = 0;
    for (let w = 0; w <= WIND_RANGE.speedMs.max; w += 0.5) {
      const r = windPaceAdjust(300, w, 0)!;
      expect(r.changePct).toBeGreaterThanOrEqual(prev);
      prev = r.changePct;
    }
  });

  it("kąt: im bliżej czoła, tym wolniej (0° ≥ 45° ≥ 90°)", () => {
    const a = windPaceAdjust(300, 8, 0)!.changePct;
    const b = windPaceAdjust(300, 8, 45)!.changePct;
    const c = windPaceAdjust(300, 8, 90)!.changePct;
    expect(a).toBeGreaterThan(b);
    expect(b).toBeGreaterThan(c);
  });

  it("szybszy biegacz traci procentowo więcej niż wolniejszy (opór rośnie z prędkością)", () => {
    expect(windPaceAdjust(240, 8, 0)!.changePct).toBeGreaterThan(windPaceAdjust(480, 8, 0)!.changePct);
  });

  it("wynik formatuje się bez „4:60” dla całej siatki", () => {
    for (let pace = 200; pace <= 600; pace += 7) {
      for (let w = 0; w <= 20; w += 2.5) {
        for (const ang of [0, 30, 150, 180]) {
          const r = windPaceAdjust(pace, w, ang)!;
          expect(formatPace(r.adjustedPaceSPerKm)).not.toMatch(/:60$/);
        }
      }
    }
  });

  it("poza zakresem i niepoprawne wejście → null", () => {
    expect(windPaceAdjust(0, 5, 0)).toBeNull();
    expect(windPaceAdjust(-300, 5, 0)).toBeNull();
    expect(windPaceAdjust(300, -1, 0)).toBeNull();
    expect(windPaceAdjust(300, 20.1, 0)).toBeNull();
    expect(windPaceAdjust(300, 5, -1)).toBeNull();
    expect(windPaceAdjust(300, 5, 361)).toBeNull();
    expect(windPaceAdjust(NaN, 5, 0)).toBeNull();
    expect(windPaceAdjust(300, NaN, 0)).toBeNull();
    expect(windPaceAdjust(300, 5, NaN)).toBeNull();
    expect(windPaceAdjust(300, Infinity, 0)).toBeNull();
  });

  it("granice zakresu są dozwolone", () => {
    expect(windPaceAdjust(300, 20, 360)).not.toBeNull();
    expect(windPaceAdjust(300, 0, 0)).not.toBeNull();
  });
});

describe("windPaceTable", () => {
  const rows = windPaceTable();

  it("has a row per wind speed and a cell per planned pace", () => {
    expect(rows.map((r) => r.windMs)).toEqual([...WIND_TABLE_SPEEDS_MS]);
    for (const r of rows) expect(r.cells.map((c) => c.plan)).toEqual(["5:00", "6:00"]);
  });

  it("matches windPaceAdjust through formatPace", () => {
    const cell = rows[1]!.cells[0]!; // 5 m/s at 5:00/km
    expect(cell.head).toBe(formatPace(windPaceAdjust(300, 5, 0)!.adjustedPaceSPerKm));
    expect(cell.tail).toBe(formatPace(windPaceAdjust(300, 5, 180)!.adjustedPaceSPerKm));
  });

  it("headwind is never faster and tailwind never slower than the plan; a stronger wind moves it further", () => {
    for (const [i, pace] of WIND_TABLE_PACES_S.entries()) {
      let prevHead: number = pace;
      let prevTail: number = pace;
      for (const r of rows) {
        const c = r.cells[i]!;
        const head = parseDuration(c.head)!;
        const tail = parseDuration(c.tail)!;
        expect(head).toBeGreaterThanOrEqual(prevHead);
        expect(tail).toBeLessThanOrEqual(prevTail);
        prevHead = head;
        prevTail = tail;
      }
    }
  });

  it("never prints a 60 in the seconds", () => {
    for (const r of rows) for (const c of r.cells) for (const v of [c.plan, c.head, c.tail]) expect(v).toMatch(/^\d+:[0-5]\d$/);
  });
});
