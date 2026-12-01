import { describe, expect, it } from "vitest";
import { distanceForLaps, lapsForDistance, trackLapsTable } from "./calculators";

describe("lapsForDistance", () => {
  it("5 km to 12,5 okrążenia 400 m", () => {
    expect(lapsForDistance(5, 400)).toBe(12.5);
  });
  it("odrzuca błędne wejście", () => {
    for (const bad of [0, -1, Number.NaN, Infinity]) {
      expect(lapsForDistance(bad, 400)).toBeNull();
      expect(lapsForDistance(5, bad)).toBeNull();
    }
  });
});

describe("distanceForLaps", () => {
  it("25 okrążeń 400 m to 10 km", () => {
    expect(distanceForLaps(25, 400)).toBe(10);
  });
  it("jest odwrotnością lapsForDistance", () => {
    expect(distanceForLaps(lapsForDistance(7.3, 250)!, 250)).toBeCloseTo(7.3, 9);
  });
  it("odrzuca błędne wejście", () => {
    expect(distanceForLaps(0, 400)).toBeNull();
    expect(distanceForLaps(3, -400)).toBeNull();
  });
});

describe("trackLapsTable", () => {
  it("zawiera 6 dystansów, półmaraton ma ok. 52,7 okrążenia 400 m", () => {
    const rows = trackLapsTable(400);
    expect(rows.map((r) => r.id)).toEqual(["1k", "3k", "5k", "10k", "hm", "marathon"]);
    expect(rows.find((r) => r.id === "hm")!.laps).toBeCloseTo(52.74, 2);
    expect(rows.find((r) => r.id === "10k")!.laps).toBe(25);
  });
  it("błędna długość okrążenia → pusta lista", () => {
    expect(trackLapsTable(0)).toEqual([]);
  });
});
