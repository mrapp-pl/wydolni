import { describe, expect, it } from "vitest";
import { parseGpx } from "./activity-gpx";
import { parseTcx } from "./activity-tcx";

const pt = (t: string, extra = "") => `<trkpt lat="52" lon="21"><time>${t}</time>${extra}</trkpt>`;
const tp = (t: string, extra = "") => `<Trackpoint><Time>${t}</Time>${extra}</Trackpoint>`;
const tcx = (pts: string) =>
  `<TrainingCenterDatabase><Activities><Activity Sport="Running"><Lap StartTime="2026-01-01T10:00:00Z"><TotalTimeSeconds>10</TotalTimeSeconds><Track>${pts}</Track></Lap></Activity></Activities></TrainingCenterDatabase>`;

describe("import GPX/TCX — czas i wartości-wartowniki (#1001)", () => {
  it("GPX: punkt z czasem 1970 nie wyznacza startu treningu", () => {
    const a = parseGpx(`<gpx><trk><trkseg>${pt("1970-01-01T00:00:00Z")}${pt("2026-01-01T10:00:00Z")}${pt("2026-01-01T10:00:10Z")}</trkseg></trk></gpx>`);
    expect(a.startedAt).toBe("2026-01-01T10:00:00.000Z");
    expect(a.samples.map((s) => s.t)).toEqual([0, 10]);
  });

  it("GPX: same punkty z czasem 1970 → NO_TIME", () => {
    expect(() => parseGpx(`<gpx><trk><trkseg>${pt("1970-01-01T00:00:00Z")}</trkseg></trk></gpx>`)).toThrow(
      expect.objectContaining({ code: "NO_TIME" }),
    );
  });

  it("GPX: tętno 65535 i wysokość −32768 znikają, próbka zostaje", () => {
    const a = parseGpx(`<gpx><trk><trkseg>${pt("2026-01-01T10:00:00Z", "<ele>-32768</ele><extensions><hr>65535</hr></extensions>")}${pt("2026-01-01T10:00:10Z", "<ele>120</ele><extensions><hr>150</hr></extensions>")}</trkseg></trk></gpx>`);
    expect(a.samples[0]).not.toHaveProperty("hr");
    expect(a.samples[0]).not.toHaveProperty("ele");
    expect(a.samples[1]).toMatchObject({ hr: 150, ele: 120 });
  });

  it("TCX: czas 1970 i wartości-wartowniki", () => {
    const a = parseTcx(
      tcx(
        tp("1970-01-01T00:00:00Z") +
          tp("2026-01-01T10:00:00Z", "<AltitudeMeters>-32768</AltitudeMeters><HeartRateBpm><Value>255</Value></HeartRateBpm>") +
          tp("2026-01-01T10:00:10Z", "<AltitudeMeters>50</AltitudeMeters><HeartRateBpm><Value>140</Value></HeartRateBpm>"),
      ),
    );
    expect(a.startedAt).toBe("2026-01-01T10:00:00.000Z");
    expect(a.samples[0]).not.toHaveProperty("hr");
    expect(a.samples[0]).not.toHaveProperty("ele");
    expect(a.samples[1]).toMatchObject({ t: 10, hr: 140, ele: 50 });
  });
});
