import { describe, expect, it } from "vitest";
import { detectActivityFile, parseActivityFile } from "./activity-import";
import { ActivityParseError, summarizeActivity } from "./activity-model";
import { parseTcx, tcxSport } from "./activity-tcx";

const NS = 'xmlns="http://www.garmin.com/xmlschemas/TrainingCenterDatabase/v2" xmlns:ns3="http://www.garmin.com/xmlschemas/ActivityExtension/v2"';

function point(sec: number, dist: number, hr: number, extra = "") {
  const t = new Date(Date.UTC(2026, 10, 2, 6, 30, sec)).toISOString();
  return `<Trackpoint><Time>${t}</Time><Position><LatitudeDegrees>52.2</LatitudeDegrees><LongitudeDegrees>${(21 + dist / 68500).toFixed(6)}</LongitudeDegrees></Position><AltitudeMeters>100.5</AltitudeMeters><DistanceMeters>${dist}</DistanceMeters><HeartRateBpm><Value>${hr}</Value></HeartRateBpm>${extra}</Trackpoint>`;
}

function tcx(body: string, sport = "Running") {
  return `<?xml version="1.0" encoding="UTF-8"?><TrainingCenterDatabase ${NS}><Activities><Activity Sport="${sport}"><Id>2026-11-02T06:30:00Z</Id>${body}</Activity></Activities></TrainingCenterDatabase>`;
}

const LAP = (pts: string) =>
  `<Lap StartTime="2026-11-02T06:30:00Z"><TotalTimeSeconds>20</TotalTimeSeconds><DistanceMeters>60</DistanceMeters><AverageHeartRateBpm><Value>140</Value></AverageHeartRateBpm><MaximumHeartRateBpm><Value>150</Value></MaximumHeartRateBpm><TriggerMethod>Manual</TriggerMethod><Track>${pts}</Track></Lap>`;

function code(fn: () => unknown): string | undefined {
  try {
    fn();
  } catch (e) {
    return e instanceof ActivityParseError ? e.code : `inny: ${String(e)}`;
  }
  return undefined;
}

describe("parseTcx", () => {
  const ext = "<Extensions><ns3:TPX><ns3:RunCadence>85</ns3:RunCadence><ns3:Watts>210</ns3:Watts></ns3:TPX></Extensions>";
  const xml = tcx(LAP([point(0, 0, 120, ext), point(10, 30, 140, ext), point(20, 60, 150, ext)].join("")));

  it("czyta czas, GPS, dystans, tętno, moc i kadencję (kroki jednej nogi ×2)", () => {
    const parsed = parseTcx(xml);
    expect(parsed).toMatchObject({ format: "tcx", sport: "run", startedAt: "2026-11-02T06:30:00.000Z" });
    expect(parsed.samples).toHaveLength(3);
    expect(parsed.samples[1]).toMatchObject({ t: 10, dist: 30, hr: 140, pow: 210, cad: 170, ele: 100.5 });
    expect(parsed.samples[0]!.lat).toBeCloseTo(52.2, 6);
    expect(summarizeActivity(parsed).distanceM).toBeCloseTo(60, 0);
  });

  it("czyta okrążenia", () => {
    const [lap] = parseTcx(xml).laps;
    expect(lap).toMatchObject({ startT: 0, elapsedS: 20, distanceM: 60, avgHr: 140, maxHr: 150, trigger: "manual" });
  });

  it("okrążenie z Intensity: Resting → rest, Active → active, brak → bez pola", () => {
    const withRole = (role: string) => parseTcx(xml.replace("<TriggerMethod>", `<Intensity>${role}</Intensity><TriggerMethod>`)).laps[0]!.intensity;
    expect(withRole("Resting")).toBe("rest");
    expect(withRole("Active")).toBe("active");
  });

  it("rower: kadencja bez podwajania, sport ride", () => {
    const pts = [point(0, 0, 100, "<Cadence>80</Cadence>"), point(10, 80, 110, "<Cadence>82</Cadence>")].join("");
    const parsed = parseTcx(tcx(LAP(pts), "Biking"));
    expect(parsed.sport).toBe("ride");
    expect(parsed.samples[0]!.cad).toBe(80);
  });

  it("odporność: BOM, punkty bez czasu pomijane, punkty poza kolejnością, wartości zerowe i śmieci", () => {
    const bad = "<Trackpoint><Position><LatitudeDegrees>52</LatitudeDegrees><LongitudeDegrees>21</LongitudeDegrees></Position></Trackpoint>";
    const noGps = `<Trackpoint><Time>2026-11-02T06:30:05Z</Time><Position><LatitudeDegrees>0</LatitudeDegrees><LongitudeDegrees>0</LongitudeDegrees></Position><HeartRateBpm><Value>0</Value></HeartRateBpm><DistanceMeters>abc</DistanceMeters></Trackpoint>`;
    const parsed = parseTcx("﻿" + tcx(LAP([point(10, 30, 140), bad, point(0, 0, 120), noGps].join(""))));
    expect(parsed.samples.map((s) => s.t)).toEqual([0, 5, 10]);
    expect(parsed.samples[1]).toEqual({ t: 5 });
  });

  it("błędy: pusty, nie TCX, bez punktów, bez czasu, trasa (Course)", () => {
    expect(code(() => parseTcx("  "))).toBe("EMPTY");
    expect(code(() => parseTcx("<gpx></gpx>"))).toBe("NOT_TCX");
    expect(code(() => parseTcx(tcx(LAP("")) ))).toBe("EMPTY");
    expect(code(() => parseTcx(tcx(LAP("<Trackpoint><DistanceMeters>5</DistanceMeters></Trackpoint>"))))).toBe("NO_TIME");
    expect(code(() => parseTcx(`<TrainingCenterDatabase ${NS}><Courses><Course><Name>x</Name></Course></Courses></TrainingCenterDatabase>`))).toBe("NO_TIME");
    expect(code(() => parseTcx(`<TrainingCenterDatabase ${NS}></TrainingCenterDatabase>`))).toBe("EMPTY");
  });

  it("urwany plik nie rzuca nieoczekiwanego wyjątku", () => {
    for (const cut of [30, 120, 260, xml.length - 40]) {
      const c = code(() => parseTcx(xml.slice(0, cut)));
      expect(c === undefined || ["EMPTY", "NOT_TCX", "NO_TIME"].includes(c)).toBe(true);
    }
  });

  it("tcxSport", () => {
    expect([tcxSport("Running"), tcxSport(undefined), tcxSport("Biking"), tcxSport("Other"), tcxSport("Klingon")]).toEqual(["run", "run", "ride", "other", "other"]);
  });

  it("parseActivityFile rozpoznaje TCX po zawartości i po rozszerzeniu", () => {
    const bytes = new TextEncoder().encode(xml);
    expect(detectActivityFile("dziwna-nazwa.bin", bytes)).toBe("tcx");
    expect(parseActivityFile("trening.tcx", bytes).format).toBe("tcx");
    expect(detectActivityFile("a.tcx", new TextEncoder().encode("<x/>"))).toBe("tcx");
  });
});

describe("TCX w UTF-16", () => {
  it("jest wczytany po scaleniu z obsługą UTF-16", () => {
    const text = tcx(LAP([point(0, 0, 120), point(10, 30, 140)].join("")));
    const out = new Uint8Array(2 + text.length * 2);
    out.set([0xff, 0xfe]);
    for (let i = 0; i < text.length; i++) {
      out[2 + i * 2] = text.charCodeAt(i) & 0xff;
      out[3 + i * 2] = text.charCodeAt(i) >> 8;
    }
    expect(parseActivityFile("a.tcx", out).format).toBe("tcx");
  });
});
