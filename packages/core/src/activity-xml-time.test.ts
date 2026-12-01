import { describe, expect, it } from "vitest";
import { parseGpx } from "./activity-gpx";
import { parseXmlTime } from "./activity-model";

const Z = Date.UTC(2026, 10, 2, 6, 30, 0);

describe("parseXmlTime", () => {
  it("czas z Z i z ułamkiem", () => {
    expect(parseXmlTime("2026-11-02T06:30:00Z")).toBe(Z);
    expect(parseXmlTime("2026-11-02T06:30:00.500Z")).toBe(Z + 500);
  });
  it("czas bez strefy to UTC", () => {
    expect(parseXmlTime("2026-11-02T06:30:00")).toBe(Z);
    expect(parseXmlTime("2026-11-02 06:30:00")).toBe(Z);
  });
  it("przesunięcie z dwukropkiem, bez dwukropka i godzinowe", () => {
    expect(parseXmlTime("2026-11-02T07:30:00+01:00")).toBe(Z);
    expect(parseXmlTime("2026-11-02T07:30:00+0100")).toBe(Z);
    expect(parseXmlTime("2026-11-02T07:30:00+01")).toBe(Z);
    expect(parseXmlTime("2026-11-02T01:30:00-0500")).toBe(Z);
  });
  it("śmieci dają NaN", () => {
    expect(parseXmlTime("wczoraj")).toBeNaN();
    expect(parseXmlTime("")).toBeNaN();
  });
});

describe("parseGpx — czas bez strefy", () => {
  it("nie zależy od strefy urządzenia", () => {
    const pts = [0, 1, 2]
      .map((i) => `<trkpt lat="52.0" lon="21.0"><time>2026-11-02T06:30:0${i}</time></trkpt>`)
      .join("");
    const a = parseGpx(`<gpx><trk><trkseg>${pts}</trkseg></trk></gpx>`);
    expect(a.startedAt).toBe("2026-11-02T06:30:00.000Z");
    expect(a.samples).toHaveLength(3);
  });
});
