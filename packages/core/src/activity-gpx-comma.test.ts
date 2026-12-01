import { describe, expect, it } from "vitest";
import { parseGpx } from "./activity-gpx";


describe("import GPX — przecinek dziesiętny w atrybutach (#1011)", () => {
  it("lat/lon z przecinkiem trafiają do próbek", () => {
    const a = parseGpx(`<gpx><trk><trkseg><trkpt lat="52,23" lon="21,01"><time>2026-01-01T10:00:00Z</time></trkpt></trkseg></trk></gpx>`);
    expect(a.samples[0]).toMatchObject({ lat: 52.23, lon: 21.01 });
  });
});
