import { describe, expect, it } from "vitest";
import { parseGpx, tagText, xmlElements } from "./activity-gpx";
import { parseTcx } from "./activity-tcx";
import { parseCourseGpx } from "./course";
import { ActivityParseError, MAX_ACTIVITY_LAPS, MAX_ACTIVITY_POINTS } from "./activity-model";

/** Czas parsowania i wynik: kod ActivityParseError albo "ok"; surowy wyjątek przepuszczamy (test ma go złapać). */
function timed(fn: () => unknown): { ms: number; result: string } {
  const t0 = performance.now();
  let result = "ok";
  try {
    fn();
  } catch (e) {
    if (!(e instanceof ActivityParseError)) throw e;
    result = e.code;
  }
  return { ms: performance.now() - t0, result };
}

// Otwarcia bez zamknięć: dawny regex `<a>([\s\S]*?)</a>`/g przewijał przy każdym tekst do końca (czas kwadratowy).
describe("parsery XML — złośliwe pliki w czasie liniowym", () => {
  const N = 200_000;

  it("TCX: 200 000 × <Lap> bez zamknięcia", () => {
    const { ms, result } = timed(() => parseTcx("<TrainingCenterDatabase><Activity>" + "<Lap>".repeat(N)));
    expect(result).toBe("EMPTY");
    expect(ms).toBeLessThan(1000);
  });

  it("TCX: 200 000 × <Trackpoint> bez zamknięcia w okrążeniu", () => {
    const xml = "<TrainingCenterDatabase><Activity><Lap>" + "<Trackpoint>".repeat(N) + "</Lap>";
    const { ms, result } = timed(() => parseTcx(xml));
    expect(result).toBe("EMPTY");
    expect(ms).toBeLessThan(1000);
  });

  it("TCX: 200 000 × <Activity bez Sport i bez >", () => {
    const { ms, result } = timed(() => parseTcx("<TrainingCenterDatabase>" + "<Activity ".repeat(N)));
    expect(result).toBe("EMPTY");
    expect(ms).toBeLessThan(1000);
  });

  it("TCX: 200 000 × <Name> w nagłówku aktywności", () => {
    const { ms, result } = timed(() => parseTcx("<TrainingCenterDatabase><Activity>" + "<Name>".repeat(N)));
    expect(result).toBe("EMPTY");
    expect(ms).toBeLessThan(1000);
  });

  it('GPX: 200 000 × <trkpt lat="1" lon="1"> bez zamknięcia', () => {
    const { ms, result } = timed(() => parseGpx("<gpx><trk><trkseg>" + '<trkpt lat="1" lon="1">'.repeat(N)));
    expect(result).toBe("EMPTY");
    expect(ms).toBeLessThan(1000);
  });

  it("GPX: 200 000 × <trkpt bez > i 200 000 × <name> w nagłówku śladu", () => {
    const a = timed(() => parseGpx("<gpx><trk><trkseg>" + "<trkpt ".repeat(N)));
    const b = timed(() => parseGpx("<gpx><trk>" + "<name>".repeat(N)));
    expect([a.result, b.result]).toEqual(["EMPTY", "EMPTY"]);
    expect(a.ms).toBeLessThan(1000);
    expect(b.ms).toBeLessThan(1000);
  });

  it("trasa GPX: 200 000 × <rtept> bez zamknięcia", () => {
    const { ms, result } = timed(() => parseCourseGpx("<gpx><rte>" + '<rtept lat="1" lon="1">'.repeat(N)));
    expect(result).toBe("EMPTY");
    expect(ms).toBeLessThan(1000);
  });

  it("tagText: wiele otwarć bez zamknięcia", () => {
    const t0 = performance.now();
    expect(tagText("<time>".repeat(N), "time")).toBeUndefined();
    expect(performance.now() - t0).toBeLessThan(1000);
  });
});

describe("parsery XML — twarde limity", () => {
  it(`GPX: więcej niż ${MAX_ACTIVITY_POINTS} punktów → TOO_BIG`, () => {
    const xml = "<gpx><trk><trkseg>" + "<trkpt/>".repeat(MAX_ACTIVITY_POINTS + 1);
    expect(timed(() => parseGpx(xml)).result).toBe("TOO_BIG");
  });

  it(`TCX: więcej niż ${MAX_ACTIVITY_LAPS} okrążeń → TOO_BIG`, () => {
    const xml = "<TrainingCenterDatabase><Activity>" + "<Lap></Lap>".repeat(MAX_ACTIVITY_LAPS + 1);
    expect(timed(() => parseTcx(xml)).result).toBe("TOO_BIG");
  });
});

describe("xmlElements", () => {
  const all = (xml: string, names: string, selfClosing = false) =>
    [...xmlElements(xml, names, { selfClosing })].map(({ attrs, body, name }) => [attrs, body, name]);

  it("prefiks przestrzeni nazw, wielkość liter i granica nazwy (hr ≠ hrv)", () => {
    expect(all(`<a:HR x="1">5</a:hr><hrv>9</hrv><hr>7</HR>`, "hr")).toEqual([
      [` x="1"`, "5", "hr"],
      ["", "7", "hr"],
    ]);
  });

  it("element samozamykający tylko z opcją selfClosing", () => {
    expect(all(`<trkpt lat="1"/><trkpt lat="2">b</trkpt>`, "trkpt", true)).toEqual([
      [` lat="1"`, "", "trkpt"],
      [` lat="2"`, "b", "trkpt"],
    ]);
    // bez opcji `/>` to zwykłe otwarcie — treść sięga do pierwszego zamknięcia
    expect(all(`<trkpt lat="1"/><trkpt lat="2">b</trkpt>`, "trkpt")).toEqual([[` lat="1"/`, `<trkpt lat="2">b`, "trkpt"]]);
  });

  it("otwarcie bez zamknięcia kończy skan, ale dalsze elementy samozamykające się liczą", () => {
    expect(all(`<p>a</p><p>b`, "p")).toEqual([["", "a", "p"]]);
    expect(all(`<p>a</p><p>b<p x="1"/>`, "p", true)).toEqual([
      ["", "a", "p"],
      [` x="1"`, "", "p"],
    ]);
  });

  it("alternatywa nazw: dopasowana nazwa w wyniku", () => {
    expect(all(`<rtept lat="1"/><trkpt lat="2"></trkpt>`, "trkpt|rtept", true).map((e) => e[2])).toEqual(["rtept", "trkpt"]);
  });
});

describe("TCX — atrybut Sport", () => {
  const lap = `<Lap StartTime="2026-11-02T06:30:00Z"><TotalTimeSeconds>1</TotalTimeSeconds><Track><Trackpoint><Time>2026-11-02T06:30:00Z</Time></Trackpoint></Track></Lap>`;
  it("z pierwszej aktywności, która go ma", () => {
    expect(parseTcx(`<TrainingCenterDatabase><Activity><Id>x</Id></Activity><Activity Sport="Biking">${lap}</Activity></TrainingCenterDatabase>`).sport).toBe("ride");
    expect(parseTcx(`<TrainingCenterDatabase><ns:Activity Sport='Walking'>${lap}</ns:Activity></TrainingCenterDatabase>`).sport).toBe("walk");
  });
});
