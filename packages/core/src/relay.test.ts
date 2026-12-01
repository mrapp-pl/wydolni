import { describe, expect, it } from "vitest";
import { decodeRelayState, encodeRelayState, isRelayIssue, relayLegLabel, relayPlan, RELAY_MAX_LEGS } from "./relay";

const plan = (...args: Parameters<typeof relayPlan>) => {
  const r = relayPlan(...args);
  if (isRelayIssue(r)) throw new Error(`oczekiwano planu, jest ${r.issue}`);
  return r;
};

describe("relayPlan", () => {
  const legs = [
    { distanceKm: 5, paceSPerKm: 330 },
    { distanceKm: 2.5, paceSPerKm: 300 },
    { distanceKm: 5, paceSPerKm: 345 },
  ];

  it("czasy zmian, godziny przekazań i suma", () => {
    const r = plan(legs, "09:00");
    expect(r.legs.map((l) => l.seconds)).toEqual([1650, 750, 1725]);
    expect(r.legs.map((l) => [l.startClock, l.endClock])).toEqual([
      ["09:00:00", "09:27:30"],
      ["09:27:30", "09:40:00"],
      ["09:40:00", "10:08:45"],
    ]);
    expect(r.totalSeconds).toBe(4125);
    expect(r.totalKm).toBe(12.5);
    expect(r.avgPaceSPerKm).toBeCloseTo(330, 5);
  });

  it("suma zmian równa czasowi zespołu (zaokrąglenie per zmiana, bez 4:60)", () => {
    const r = plan([{ distanceKm: 1.234, paceSPerKm: 299.7 }, { distanceKm: 3.3, paceSPerKm: 301.3 }]);
    expect(r.legs.reduce((s, l) => s + l.seconds, 0)).toBe(r.totalSeconds);
    expect(Number.isInteger(r.totalSeconds)).toBe(true);
  });

  it("bez godziny startu: bez godzin przekazań", () => {
    const r = plan(legs);
    expect(r.legs.every((l) => l.startClock === null && l.endClock === null)).toBe(true);
    expect(plan(legs, "  ").legs[0]!.startClock).toBeNull();
  });

  it("przekroczenie północy: przesunięcie dnia", () => {
    const r = plan([{ distanceKm: 10, paceSPerKm: 360 }], "23:30");
    expect(r.legs[0]!.endClock).toBe("00:30:00");
    expect(r.legs[0]!.endDayOffset).toBe(1);
  });

  it("odrzuca błędne dane", () => {
    expect(relayPlan([], "09:00")).toEqual({ issue: "no_legs" });
    expect(relayPlan(Array.from({ length: RELAY_MAX_LEGS + 1 }, () => legs[0]!))).toEqual({ issue: "too_many_legs" });
    expect(relayPlan([{ distanceKm: 0, paceSPerKm: 300 }])).toEqual({ issue: "distance" });
    expect(relayPlan([{ distanceKm: Number.NaN, paceSPerKm: 300 }])).toEqual({ issue: "distance" });
    expect(relayPlan([{ distanceKm: 5, paceSPerKm: 60 }])).toEqual({ issue: "pace" });
    expect(relayPlan([{ distanceKm: 5, paceSPerKm: Number.POSITIVE_INFINITY }])).toEqual({ issue: "pace" });
    expect(relayPlan(legs, "25:00")).toEqual({ issue: "start_time" });
  });

  it("podpis zmiany używa helperów formatowania", () => {
    expect(relayLegLabel(plan(legs).legs[0]!)).toBe("5 km · 5:30/km · 27:30");
  });
});

describe("stan w adresie", () => {
  const state = { startTime: "09:05", legs: [{ distanceKm: 5, paceSPerKm: 330 }, { distanceKm: 2.5, paceSPerKm: 300 }] };

  it("round-trip", () => {
    const code = encodeRelayState(state);
    expect(code).toBe("0905_5@330_2.5@300");
    expect(decodeRelayState(code)).toEqual(state);
  });

  it("bez startu", () => {
    const code = encodeRelayState({ startTime: null, legs: state.legs });
    expect(code).toBe("_5@330_2.5@300");
    expect(decodeRelayState(code)).toEqual({ startTime: null, legs: state.legs });
  });

  it("obcy lub zmanipulowany kod → null", () => {
    for (const bad of ["", "x", "0905", "0905_", "2599_5@330", "0905_5-330", "0905_5@3", "0905_abc@330", `0905_${"5@330_".repeat(25)}5@330`, "a".repeat(500)]) {
      expect(decodeRelayState(bad)).toBeNull();
    }
    expect(decodeRelayState(null)).toBeNull();
    expect(decodeRelayState(undefined)).toBeNull();
  });
});
