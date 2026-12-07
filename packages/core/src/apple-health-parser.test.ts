import { describe, expect, it } from "vitest";
import { appleDateToIso, createAppleHealthParser, findAppleExportEntry, parseAppleHealthExport } from "./apple-health-parser";
import { mapHealthRecords } from "./health-import";

const rec = (type: string, extra: string) =>
  `<Record type="${type}" sourceName="iPhone" creationDate="2026-12-01 08:00:00 +0100" ${extra}/>`;
const wrap = (body: string) =>
  `<?xml version="1.0"?>\n<!DOCTYPE HealthData [\n<!ELEMENT HealthData (Record|Workout)*>\n]>\n<HealthData locale="pl_PL">\n${body}\n</HealthData>`;

const STEPS = "HKQuantityTypeIdentifierStepCount";
const RHR = "HKQuantityTypeIdentifierRestingHeartRate";
const HRV = "HKQuantityTypeIdentifierHeartRateVariabilitySDNN";
const MASS = "HKQuantityTypeIdentifierBodyMass";
const SLEEP = "HKCategoryTypeIdentifierSleepAnalysis";

describe("appleDateToIso", () => {
  it("zamienia datę z przesunięciem na UTC", () => {
    expect(appleDateToIso("2026-12-01 07:00:00 +0100")).toBe("2026-12-01T06:00:00.000Z");
    expect(appleDateToIso("2026-07-01 07:00:00 +0200")).toBe("2026-07-01T05:00:00.000Z");
    expect(appleDateToIso("2026-07-01 07:00:00 -0500")).toBe("2026-07-01T12:00:00.000Z");
  });
  it("zły format → null", () => {
    expect(appleDateToIso("wczoraj")).toBeNull();
    expect(appleDateToIso(undefined)).toBeNull();
    expect(appleDateToIso("2026-13-45 99:00:00 +0100")).toBeNull();
  });
});

describe("parseAppleHealthExport", () => {
  it("czyta tętno spoczynkowe, HRV i wagę (kg, lb)", () => {
    const r = parseAppleHealthExport(wrap([
      rec(RHR, `unit="count/min" startDate="2026-12-01 06:00:00 +0100" endDate="2026-12-01 06:00:00 +0100" value="52"`),
      rec(HRV, `unit="ms" startDate="2026-12-01 03:00:00 +0100" endDate="2026-12-01 03:00:00 +0100" value="61.5"`),
      rec(MASS, `unit="kg" startDate="2026-12-01 07:00:00 +0100" endDate="2026-12-01 07:00:00 +0100" value="78.4"`),
      rec(MASS, `unit="lb" startDate="2026-12-02 07:00:00 +0100" endDate="2026-12-02 07:00:00 +0100" value="172"`),
    ].join("\n")));
    expect(r.error).toBeUndefined();
    expect(r.records.map((x) => x.kind)).toEqual(["resting_hr", "hrv", "weight", "weight"]);
    expect(r.records[3]).toMatchObject({ kind: "weight", value: 172, unit: "lb" });
  });

  it("kroki: iPhone i Zegarek się nakładają — bierzemy źródło z większą sumą, nie suma obu", () => {
    const a = (src: string, h: number, v: number) =>
      `<Record type="${STEPS}" sourceName="${src}" unit="count" startDate="2026-12-01 ${String(h).padStart(2, "0")}:00:00 +0100" endDate="2026-12-01 ${String(h).padStart(2, "0")}:30:00 +0100" value="${v}"/>`;
    const r = parseAppleHealthExport(wrap([a("iPhone", 8, 1000), a("iPhone", 9, 500), a("Apple Watch", 8, 1100), a("Apple Watch", 9, 600)].join("\n")));
    const steps = r.records.filter((x) => x.kind === "steps");
    expect(steps).toHaveLength(1);
    expect(steps[0]).toMatchObject({ count: 1700, id: "steps:2026-12-01" });
  });

  it("sen: łączy fazy w sesję, liczy tylko „asleep”, nakładające się źródła nie dublują", () => {
    const s = (src: string, from: string, to: string, v: string) =>
      `<Record type="${SLEEP}" sourceName="${src}" startDate="2026-12-01 ${from} +0100" endDate="${to.startsWith("2026") ? to : `2026-12-01 ${to}`} +0100" value="${v}"/>`;
    const r = parseAppleHealthExport(wrap([
      s("iPhone", "22:00:00", "2026-12-02 06:30:00", "HKCategoryValueSleepAnalysisInBed"),
      s("Apple Watch", "23:00:00", "23:04:00", "HKCategoryValueSleepAnalysisAsleepCore"),
      s("Apple Watch", "23:04:00", "2026-12-02 01:00:00", "HKCategoryValueSleepAnalysisAsleepDeep"),
      s("Apple Watch", "2026-12-02 01:00:00", "2026-12-02 01:10:00", "HKCategoryValueSleepAnalysisAwake").replace('2026-12-01 2026-12-02', '2026-12-02'),
      s("Apple Watch", "2026-12-02 01:10:00", "2026-12-02 06:00:00", "HKCategoryValueSleepAnalysisAsleepREM").replace('2026-12-01 2026-12-02', '2026-12-02'),
      s("iPhone", "23:30:00", "2026-12-02 05:00:00", "HKCategoryValueSleepAnalysisAsleepUnspecified"),
    ].join("\n")));
    const sleeps = r.records.filter((x) => x.kind === "sleep");
    expect(sleeps).toHaveLength(1);
    expect(sleeps[0]).toMatchObject({ start: "2026-12-01T22:00:00.000Z", end: "2026-12-02T05:00:00.000Z" });
  });

  it("trening: typ, dystans (km/mi), średnie tętno z WorkoutStatistics, strefa czasu", () => {
    const xml = wrap(`
<Workout workoutActivityType="HKWorkoutActivityTypeRunning" duration="30" durationUnit="min" totalDistance="5.2" totalDistanceUnit="km" sourceName="Apple Watch" startDate="2026-12-01 07:00:00 +0100" endDate="2026-12-01 07:30:00 +0100">
 <MetadataEntry key="x" value="y"/>
 <WorkoutStatistics type="HKQuantityTypeIdentifierHeartRate" average="151.4" unit="count/min"/>
</Workout>
<Workout workoutActivityType="HKWorkoutActivityTypeWalking" totalDistance="2" totalDistanceUnit="mi" sourceName="iPhone" startDate="2026-12-02 07:00:00 +0100" endDate="2026-12-02 07:40:00 +0100"/>
<Workout workoutActivityType="HKWorkoutActivityTypeYoga" sourceName="iPhone" startDate="2026-12-03 07:00:00 +0100" endDate="2026-12-03 07:40:00 +0100">
 <WorkoutStatistics type="HKQuantityTypeIdentifierDistanceWalkingRunning" sum="1.5" unit="km"/>
</Workout>`);
    const r = parseAppleHealthExport(xml);
    expect(r.error).toBeUndefined();
    const w = r.records.filter((x) => x.kind === "workout");
    expect(w).toHaveLength(3);
    expect(w[0]).toMatchObject({ sport: "running", start: "2026-12-01T06:00:00.000Z", distanceM: 5200, avgHr: 151.4 });
    expect(w[1]).toMatchObject({ sport: "walking" });
    expect((w[1] as { distanceM: number }).distanceM).toBeCloseTo(3218.688, 2);
    expect(w[2]).toMatchObject({ sport: "yoga", distanceM: 1500 });
  });

  it("pomija Stravę, złe jednostki, wartości i daty; liczy duplikaty", () => {
    const r = parseAppleHealthExport(wrap([
      `<Record type="${RHR}" sourceName="Strava" unit="count/min" startDate="2026-12-01 06:00:00 +0100" endDate="2026-12-01 06:00:00 +0100" value="50"/>`,
      rec(HRV, `unit="s" startDate="2026-12-01 03:00:00 +0100" endDate="2026-12-01 03:00:00 +0100" value="0.06"`),
      rec(RHR, `unit="count/min" startDate="2026-12-01 06:00:00 +0100" endDate="2026-12-01 06:00:00 +0100" value="abc"`),
      rec(RHR, `unit="count/min" startDate="kiedyś" endDate="2026-12-01 06:00:00 +0100" value="50"`),
      rec(MASS, `unit="stone" startDate="2026-12-01 07:00:00 +0100" endDate="2026-12-01 07:00:00 +0100" value="12"`),
      rec(RHR, `unit="count/min" startDate="2026-12-01 06:00:00 +0100" endDate="2026-12-01 06:00:00 +0100" value="52"`),
      rec(RHR, `unit="count/min" startDate="2026-12-01 06:00:00 +0100" endDate="2026-12-01 06:00:00 +0100" value="52"`),
    ].join("\n")));
    expect(r.records).toHaveLength(1);
    expect(r.skipped.map((x) => x.reason)).toEqual(["strava_not_allowed", "bad_unit", "bad_value", "bad_time", "bad_unit", "duplicate"]);
    const sw = parseAppleHealthExport(wrap(
      `<Workout workoutActivityType="HKWorkoutActivityTypeRunning" sourceName="Strava" startDate="2026-12-01 07:00:00 +0100" endDate="2026-12-01 07:30:00 +0100"/>`,
    ));
    expect(sw.records).toEqual([]);
    expect(sw.skipped).toEqual([{ type: "Workout", reason: "strava_not_allowed" }]);
  });

  it("niewspierane typy tylko liczy, nie pomija z powodem", () => {
    const r = parseAppleHealthExport(wrap(rec("HKQuantityTypeIdentifierActiveEnergyBurned", `unit="kcal" startDate="2026-12-01 06:00:00 +0100" endDate="2026-12-01 06:10:00 +0100" value="40"`)));
    expect(r.ignored).toEqual({ ActiveEnergyBurned: 1 });
    expect(r.skipped).toEqual([]);
  });

  it("dekoduje encje i obsługuje cudzysłów pojedynczy", () => {
    const r = parseAppleHealthExport(`<Record type='${MASS}' sourceName='Waga &amp; Co' unit='kg' startDate='2026-12-01 07:00:00 +0100' endDate='2026-12-01 07:00:00 +0100' value='80'/>`);
    expect(r.records).toHaveLength(1);
  });

  it("wynik przechodzi przez mapHealthRecords bez zmian", () => {
    const r = parseAppleHealthExport(wrap([
      rec(RHR, `unit="count/min" startDate="2026-12-01 06:00:00 +0100" endDate="2026-12-01 06:00:00 +0100" value="52"`),
      rec(MASS, `unit="lb" startDate="2026-12-01 07:00:00 +0100" endDate="2026-12-01 07:00:00 +0100" value="172"`),
      rec(SLEEP, `startDate="2026-11-30 23:00:00 +0100" endDate="2026-12-01 06:30:00 +0100" value="HKCategoryValueSleepAnalysisAsleepCore"`),
      `<Record type="${STEPS}" sourceName="iPhone" unit="count" startDate="2026-12-01 08:00:00 +0100" endDate="2026-12-01 09:00:00 +0100" value="3000"/>`,
      `<Workout workoutActivityType="HKWorkoutActivityTypeCycling" totalDistance="20" totalDistanceUnit="km" sourceName="iPhone" startDate="2026-12-01 10:00:00 +0100" endDate="2026-12-01 11:00:00 +0100"/>`,
    ].join("\n")));
    const m = mapHealthRecords(r.records);
    expect(m.rejected).toEqual([]);
    expect(m.workouts).toHaveLength(1);
    expect(m.workouts[0]).toMatchObject({ sport: "ride", distanceM: 20000, durationS: 3600 });
    expect(m.wellness).toEqual([
      { day: "2026-12-01", source: "apple_health", resting_hr: 52, weight_kg: 78, steps: 3000, sleep_minutes: 450 },
    ]);
  });
});

describe("kawałkami", () => {
  it("wynik nie zależy od podziału tekstu (także w środku znacznika)", () => {
    const xml = wrap([
      rec(RHR, `unit="count/min" startDate="2026-12-01 06:00:00 +0100" endDate="2026-12-01 06:00:00 +0100" value="52"`),
      `<Workout workoutActivityType="HKWorkoutActivityTypeRunning" sourceName="iPhone" startDate="2026-12-01 07:00:00 +0100" endDate="2026-12-01 07:30:00 +0100">`,
      ` <WorkoutStatistics type="HKQuantityTypeIdentifierHeartRate" average="150" unit="count/min"/>`,
      `</Workout>`,
    ].join("\n"));
    const whole = parseAppleHealthExport(xml);
    for (const size of [1, 7, 33, 100]) {
      const p = createAppleHealthParser();
      for (let i = 0; i < xml.length; i += size) p.push(xml.slice(i, i + size));
      expect(p.finish()).toEqual(whole);
    }
    expect(whole.records).toHaveLength(2);
  });
});

describe("wejście wrogie lub zepsute", () => {
  it("własne encje w DTD → odrzucone (miliard śmiechów)", () => {
    const xml = `<?xml version="1.0"?><!DOCTYPE lolz [<!ENTITY a "aaaaaaaaaa"><!ENTITY b "&a;&a;&a;&a;">]><HealthData/>`;
    const r = parseAppleHealthExport(xml);
    expect(r.error).toBe("unsafe_dtd");
    expect(r.records).toEqual([]);
  });

  it("ogromny znacznik → odrzucony, także gdy niezamknięty", () => {
    const big = `<Record type="${STEPS}" value="1" junk="${"x".repeat(40_000)}"/>`;
    expect(parseAppleHealthExport(big).error).toBe("oversized_tag");
    const open = `<Record type="${STEPS}" junk="${"x".repeat(40_000)}`;
    expect(parseAppleHealthExport(open).error).toBe("oversized_tag");
    const p = createAppleHealthParser();
    p.push(`<Record junk="`);
    for (let i = 0; i < 10; i++) p.push("y".repeat(5_000));
    expect(p.finish().error).toBe("oversized_tag");
  });

  it("zagnieżdżone Workout bez końca → odrzucone, bez wyjątku", () => {
    const xml = `<Workout workoutActivityType="HKWorkoutActivityTypeRunning">`.repeat(10_000);
    expect(parseAppleHealthExport(xml).error).toBe("bad_nesting");
  });

  it("głębokie zagnieżdżenie obcych znaczników nie przewraca parsera", () => {
    const xml = "<a>".repeat(200_000) + "</a>".repeat(200_000);
    const r = parseAppleHealthExport(xml);
    expect(r.error).toBeUndefined();
    expect(r.records).toEqual([]);
  });

  it("limit liczby elementów", () => {
    const xml = Array.from({ length: 5 }, () => rec(RHR, `unit="count/min" startDate="2026-12-01 06:00:00 +0100" endDate="2026-12-01 06:00:00 +0100" value="52"`)).join("");
    const r = parseAppleHealthExport(xml, { maxTagChars: 16_384, maxElements: 3, maxSkipped: 10 });
    expect(r.error).toBe("too_many_elements");
  });

  it("lista pominiętych jest ograniczona, reszta tylko liczona", () => {
    const xml = Array.from({ length: 10 }, () => rec(RHR, `unit="count/min" startDate="x" endDate="y" value="1"`)).join("");
    const r = parseAppleHealthExport(xml, { maxTagChars: 16_384, maxElements: 100, maxSkipped: 4 });
    expect(r.skipped).toHaveLength(4);
    expect(r.skippedOverflow).toBe(6);
  });

  it("pusty i śmieciowy tekst nie rzucają", () => {
    expect(parseAppleHealthExport("").records).toEqual([]);
    expect(parseAppleHealthExport("<<<>>> &&& <Record").records).toEqual([]);
  });
});

describe("findAppleExportEntry", () => {
  const e = (name: string, size = 1) => ({ name, size, isDirectory: false });
  it("picks export.xml, not the CDA copy or route files", () => {
    const hit = findAppleExportEntry([e("apple_health_export/export_cda.xml", 999), e("apple_health_export/workout-routes/route_1.gpx"), e("apple_health_export/export.xml", 5)]);
    expect(hit?.name).toBe("apple_health_export/export.xml");
  });
  it("accepts a bare file name and returns null when absent", () => {
    expect(findAppleExportEntry([e("export.xml")])?.name).toBe("export.xml");
    expect(findAppleExportEntry([e("notes.txt"), { name: "export.xml/", size: 0, isDirectory: true }])).toBeNull();
  });
});
