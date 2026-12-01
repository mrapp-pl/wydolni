import { describe, expect, it } from "vitest";
import { syntheticGpx, syntheticSamples } from "./activity-fixtures";
import { decodeXml, parseGpx, gpxSport } from "./activity-gpx";
import { ActivityParseError, summarizeActivity } from "./activity-model";

const START = "2026-11-02T06:30:00.000Z";

function expectCode(fn: () => unknown, code: string) {
  try {
    fn();
  } catch (error) {
    expect(error).toBeInstanceOf(ActivityParseError);
    expect((error as ActivityParseError).code).toBe(code);
    return;
  }
  throw new Error("brak błędu");
}

describe("parseGpx", () => {
  it("czyta ślad Garmin: czas, pozycja, wysokość, tętno, kadencja (podwojona)", () => {
    const samples = syntheticSamples([{ durationS: 1200, speed: 1000 / 300, hr: [130, 150], cad: 170 }]);
    const xml = syntheticGpx(samples, { startedAt: START, name: "Poranny bieg &amp; rozruch", type: "running", halfCadence: true });
    const parsed = parseGpx(xml);
    expect(parsed).toMatchObject({ format: "gpx", sport: "run", title: "Poranny bieg & rozruch", startedAt: START });
    expect(parsed.samples).toHaveLength(samples.length);
    expect(parsed.samples[10]).toMatchObject({ t: 10, hr: samples[10]!.hr, cad: 170 });
    expect(parsed.samples[10]!.lat).toBeCloseTo(52.2, 6);
    const totals = summarizeActivity(parsed);
    expect(totals.distanceM! / 4000).toBeCloseTo(1, 2);
    expect(totals.durationS).toBe(1200);
  });

  it("Strava: kod typu, prefiksy przestrzeni nazw, CDATA, kilka segmentów (pauza)", () => {
    const xml = `<?xml version="1.0"?>
<gpx:gpx xmlns:gpx="http://www.topografix.com/GPX/1/1">
 <gpx:trk><gpx:name><![CDATA[Bieg <10 km>]]></gpx:name><gpx:type>9</gpx:type>
  <gpx:trkseg>
   <gpx:trkpt lat="52.2000" lon="21.0000"><gpx:ele>100.0</gpx:ele><gpx:time>2026-11-02T06:30:00Z</gpx:time></gpx:trkpt>
   <gpx:trkpt lat="52.2000" lon="21.0015"><gpx:ele>101.0</gpx:ele><gpx:time>2026-11-02T06:30:30Z</gpx:time></gpx:trkpt>
  </gpx:trkseg>
  <gpx:trkseg>
   <gpx:trkpt lat="52.2000" lon="21.0016"><gpx:time>2026-11-02T06:33:00Z</gpx:time></gpx:trkpt>
   <gpx:trkpt lat="52.2000" lon="21.0031"><gpx:time>2026-11-02T06:33:30Z</gpx:time></gpx:trkpt>
  </gpx:trkseg>
 </gpx:trk>
</gpx:gpx>`;
    const parsed = parseGpx(xml);
    expect(parsed.title).toBe("Bieg <10 km>");
    expect(parsed.sport).toBe("run");
    expect(parsed.samples.map((s) => s.t)).toEqual([0, 30, 180, 210]);
    const totals = summarizeActivity(parsed);
    expect(totals.durationS).toBe(60); // postój między segmentami nie jest ruchem
    expect(totals.elapsedS).toBe(210);
  });

  it("samozamykające się punkty i brak nazwy", () => {
    const xml = `<gpx><trk><trkseg><trkpt lat="52" lon="21"/><trkpt lat="52.001" lon="21"><time>2026-11-02T06:30:10Z</time></trkpt></trkseg></trk></gpx>`;
    const parsed = parseGpx(xml);
    expect(parsed.title).toBeNull();
    expect(parsed.samples).toHaveLength(1);
  });

  it("błędy z kodem: pusty, nie-GPX, trasa bez czasu", () => {
    expectCode(() => parseGpx(""), "EMPTY");
    expectCode(() => parseGpx("<html></html>"), "NOT_GPX");
    expectCode(() => parseGpx(`<gpx><rte><rtept lat="52" lon="21"/></rte></gpx>`), "NO_TIME");
    expectCode(() => parseGpx(`<gpx><trk><trkseg><trkpt lat="52" lon="21"><ele>1</ele></trkpt></trkseg></trk></gpx>`), "NO_TIME");
    expectCode(() => parseGpx(`<gpx><trk><trkseg></trkseg></trk></gpx>`), "EMPTY");
  });
});

describe("gpxSport", () => {
  it("rozpoznaje typy", () => {
    expect(gpxSport("running")).toBe("run");
    expect(gpxSport("trail_running")).toBe("trail_run");
    expect(gpxSport("treadmill_running")).toBe("treadmill");
    expect(gpxSport("cycling")).toBe("ride");
    expect(gpxSport("1")).toBe("ride");
    expect(gpxSport(undefined)).toBe("run");
    expect(gpxSport("yoga")).toBe("other");
  });
});

describe("decodeXml", () => {
  it("dekoduje encje nazwane i liczbowe", () => {
    expect(decodeXml("a &amp; b &lt;c&gt; &#65;&#x42;")).toBe("a & b <c> AB");
  });

  it("nie rzuca wyjątku dla kodu poza zakresem Unicode", () => {
    expect(decodeXml("x &#99999999; y")).toBe("x &#99999999; y");
    expect(decodeXml("x &#x110000; y")).toBe("x &#x110000; y");
  });

  it("zostawia nieznane encje bez zmian", () => {
    expect(decodeXml("&nieznana;")).toBe("&nieznana;");
  });
});
