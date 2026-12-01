import { describe, expect, it } from "vitest";
import { syntheticGpx, syntheticSamples } from "./activity-fixtures";
import { ActivityParseError } from "./activity-model";
import { parseActivityFile } from "./activity-import";

const enc = (s: string) => new TextEncoder().encode(s);

/** Parser może zwrócić wynik albo ActivityParseError — nigdy surowy wyjątek (TypeError, RangeError…). */
function outcome(name: string, bytes: Uint8Array): "ok" | "parse-error" {
  try {
    parseActivityFile(name, bytes);
    return "ok";
  } catch (e) {
    if (e instanceof ActivityParseError) return "parse-error";
    throw e;
  }
}

describe("import plików — odporność na błędne dane", () => {
  const good = syntheticGpx(syntheticSamples([{ durationS: 120, speed: 3 }]), { startedAt: "2026-01-01T10:00:00Z" });
  const tcx = `<?xml version="1.0"?><TrainingCenterDatabase><Activities><Activity Sport="Running"><Id>2026-01-01T10:00:00Z</Id><Lap StartTime="2026-01-01T10:00:00Z"><Track>
    <Trackpoint><Time>2026-01-01T10:00:00Z</Time><Position><LatitudeDegrees>52.2</LatitudeDegrees><LongitudeDegrees>21.0</LongitudeDegrees></Position></Trackpoint>
    </Track></Lap></Activity></Activities></TrainingCenterDatabase>`;

  const cases: [string, string, Uint8Array][] = [
    ["GPX ucięty w połowie", "a.gpx", enc(good.slice(0, Math.floor(good.length / 2)))],
    ["GPX ucięty w znaczniku", "a.gpx", enc(good.slice(0, 120))],
    ["GPX bez punktów", "a.gpx", enc('<?xml version="1.0"?><gpx version="1.1"><trk><trkseg></trkseg></trk></gpx>')],
    ["GPX z pustymi współrzędnymi", "a.gpx", enc('<gpx><trk><trkseg><trkpt lat="" lon=""><time></time></trkpt></trkseg></trk></gpx>')],
    ["GPX ze współrzędnymi NaN", "a.gpx", enc('<gpx><trk><trkseg><trkpt lat="abc" lon="x"><time>zła data</time></trkpt></trkseg></trk></gpx>')],
    ["GPX z samą datą w złym formacie", "a.gpx", enc('<gpx><trk><trkseg><trkpt lat="52" lon="21"><time>31/12/2026</time></trkpt></trkseg></trk></gpx>')],
    ["GPX z BOM", "a.gpx", new Uint8Array([0xef, 0xbb, 0xbf, ...enc(good)])],
    ["GPX z nieparzystymi cudzysłowami", "a.gpx", enc("<gpx><trk><trkseg><trkpt lat='52 lon=\"21></trkpt></trkseg></trk></gpx>")],
    ["TCX ucięty", "a.tcx", enc(tcx.slice(0, 200))],
    ["TCX bez czasu", "a.tcx", enc("<TrainingCenterDatabase><Activities><Activity><Lap><Track><Trackpoint></Trackpoint></Track></Lap></Activity></Activities></TrainingCenterDatabase>")],
    ["TCX poprawny, jeden punkt", "a.tcx", enc(tcx)],
    ["rozszerzenie .gpx, treść HTML", "a.gpx", enc("<html><body>404</body></html>")],
    ["rozszerzenie .tcx, treść JSON", "a.tcx", enc('{"a":1}')],
    ["losowe bajty jako .fit", "a.fit", Uint8Array.from({ length: 64 }, (_, i) => (i * 37) % 256)],
    ["same zera jako .gpx", "a.gpx", new Uint8Array(512)],
    ["same znaki < jako .gpx", "a.gpx", enc("<".repeat(5000))],
    ["bez rozszerzenia", "plik", enc(good)],
    ["rozszerzenie wielkimi literami", "TRASA.GPX", enc(good)],
    ["pusty plik", "a.gpx", new Uint8Array(0)],
  ];

  it.each(cases)("%s → wynik albo ActivityParseError", (_label, name, bytes) => {
    expect(["ok", "parse-error"]).toContain(outcome(name, bytes));
  });

  it("ucięcie poprawnego GPX w każdym 7. bajcie nie wywala parsera", () => {
    const bytes = enc(good);
    for (let cut = 0; cut < bytes.length; cut += 7) outcome("a.gpx", bytes.slice(0, cut));
  });
});
