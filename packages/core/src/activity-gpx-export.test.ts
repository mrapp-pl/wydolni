import { describe, expect, it } from "vitest";
import { activityToGpx, canExportGpx, gpxFileName } from "./activity-gpx-export";
import { parseGpx } from "./activity-gpx";
import { syntheticSamples } from "./activity-fixtures";

const START = "2026-11-02T06:30:00.000Z";

describe("activityToGpx", () => {
  const samples = syntheticSamples([{ durationS: 600, speed: 3, hr: [120, 150], cad: 170 }], { stepS: 5 });

  it("round-trip przez parseGpx: czas, pozycja, tętno, kadencja, nazwa i sport", () => {
    const parsed = parseGpx(activityToGpx({ title: "Bieg <&> \"rano\"", sport: "run", startedAt: START, samples }));
    expect(parsed).toMatchObject({ sport: "run", title: "Bieg <&> \"rano\"", startedAt: START });
    expect(parsed.samples).toHaveLength(samples.length);
    expect(parsed.samples[10]).toMatchObject({ t: samples[10]!.t, hr: samples[10]!.hr, cad: 170 });
    expect(parsed.samples[10]!.lon!).toBeCloseTo(samples[10]!.lon!, 5);
    expect(parsed.samples[10]!.ele!).toBeCloseTo(samples[10]!.ele!, 1);
  });

  it("rower: kadencja bez dzielenia, sport cycling", () => {
    const ride = syntheticSamples([{ durationS: 60, speed: 8, cad: 85 }], { stepS: 5 });
    const parsed = parseGpx(activityToGpx({ title: null, sport: "ride", startedAt: START, samples: ride }));
    expect(parsed.sport).toBe("ride");
    expect(parsed.samples[3]!.cad).toBe(85);
    expect(parsed.title).toBeNull();
  });

  it("pomija próbki bez GPS, a bez trasy rzuca RangeError", () => {
    const mixed = [{ t: 0 }, ...samples.slice(0, 3), { t: 99, hr: 100 }];
    expect(parseGpx(activityToGpx({ title: null, sport: "run", startedAt: START, samples: mixed })).samples).toHaveLength(3);
    const noGps = syntheticSamples([{ durationS: 60, speed: 3 }], { noGps: true });
    expect(canExportGpx(noGps)).toBe(false);
    expect(() => activityToGpx({ title: null, sport: "run", startedAt: START, samples: noGps })).toThrow(RangeError);
    expect(() => activityToGpx({ title: null, sport: "run", startedAt: "nie-data", samples })).toThrow(RangeError);
    expect(canExportGpx(null)).toBe(false);
    expect(canExportGpx(samples)).toBe(true);
  });
});

describe("gpxFileName", () => {
  it("usuwa polskie znaki i znaki specjalne", () => {
    expect(gpxFileName("2026-11-02", "Bieg po Łodzi / żółć!")).toBe("2026-11-02-bieg-po-lodzi-zolc.gpx");
  });
  it("pusty lub pominięty tytuł daje nazwę zastępczą", () => {
    expect(gpxFileName("2026-11-02", null)).toBe("2026-11-02-trening.gpx");
    expect(gpxFileName("2026-11-02", "???")).toBe("2026-11-02-trening.gpx");
  });
  it("obcina długi tytuł bez końcowego myślnika", () => {
    expect(gpxFileName("2026-11-02", `${"a".repeat(39)} bbbb`)).toBe(`2026-11-02-${"a".repeat(39)}.gpx`);
  });
});
