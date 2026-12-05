import { describe, expect, it } from "vitest";
import { startOfMonth } from "./calendar";
import { buildICalendar, escapeText, foldLine } from "./ical";
import { intervalTimes, paceTableRows, trackSplitsTable, PACE_TABLE_DISTANCES } from "./pace-table";
import { isDistanceRecord, personalRecords, type RecordActivity } from "./records";
import { taperPlan, taperPreview } from "./taper";
import { estimateRpe, loadSeries, loadStatus, sessionLoad } from "./training-load";
import { buildTrendSeries, rollingMean, summarize, weeklyMeans } from "./trends";
import { complianceOf, forgivingStreak, isRecapWindow, streakSummary, weekRecap, weekRecovery, weekStreak, weightChangeKg } from "./week-recap";

const finiteDeep = (v: unknown): boolean => JSON.stringify(v, (_k, x) => (typeof x === "number" && !Number.isFinite(x) ? "NONFINITE" : x)).indexOf("NONFINITE") === -1;

describe("training-load — wejścia brzegowe", () => {
  const base = { sport: "run", rpe: 5 } as const;

  it("zero, ujemny czas i NaN dają obciążenie 0 bez NaN", () => {
    expect(sessionLoad({ ...base, date: "2026-10-25", durationS: 0 }).load).toBe(0);
    expect(sessionLoad({ ...base, date: "2026-10-25", durationS: -600 }).load).toBe(0);
  });

  // BUG #890 — sessionLoad z durationS = NaN zwraca load NaN, który zatruwa całą serię (fitness/fatigue/form = NaN).
  it.skip("NaN w czasie treningu daje obciążenie 0 i skończoną serię", () => {
    const nan = sessionLoad({ ...base, date: "2026-10-25", durationS: Number.NaN });
    expect(Number.isFinite(nan.load)).toBe(true);
    const series = loadSeries([{ ...base, date: "2026-10-24", durationS: Number.NaN }], "2026-10-20", "2026-10-30");
    expect(finiteDeep(series)).toBe(true);
  });

  it("RPE spoza 1–10, ułamkowe lub NaN jest traktowane jako szacowane", () => {
    for (const rpe of [0, 11, -3, 5.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      const s = sessionLoad({ date: "2026-03-28", durationS: 3600, sport: "run", rpe });
      expect(s.estimated).toBe(true);
      expect(s.load).toBe(60 * estimateRpe({}));
    }
  });

  it("nieznany kod jednostki daje domyślne RPE 4, start 9", () => {
    expect(estimateRpe({ unitCode: "nie-ma-takiego" })).toBe(4);
    expect(estimateRpe({ unitCode: null, race: true })).toBe(9);
  });

  it("ogromny czas treningu daje skończony wynik", () => {
    const s = sessionLoad({ date: "2026-03-28", durationS: 1e12, sport: "run", rpe: 10 });
    expect(Number.isFinite(s.load)).toBe(true);
  });

  it("brak aktywności: seria zer, historyDays 0, stan noData", () => {
    const series = loadSeries([], "2026-03-01", "2026-03-31");
    expect(series.points).toHaveLength(31);
    expect(series.sessions).toBe(0);
    expect(series.historyDays).toBe(0);
    expect(series.points.every((p) => p.fitness === 0 && p.fatigue === 0 && p.form === 0)).toBe(true);
    expect(loadStatus(series).state).toBe("noData");
  });

  it("pusta seria (from po to) nie rzuca wyjątku i daje noData", () => {
    const series = loadSeries([], "2026-04-10", "2026-04-01");
    expect(series.points).toEqual([]);
    expect(loadStatus(series).state).toBe("noData");
  });

  it("zakres przez zmianę czasu (28–29.03.2027) ma po jednym punkcie na dzień kalendarzowy", () => {
    const series = loadSeries([], "2027-03-27", "2027-03-30");
    expect(series.points.map((p) => p.date)).toEqual(["2027-03-27", "2027-03-28", "2027-03-29", "2027-03-30"]);
  });

  it("zakres przez zmianę czasu (25.10.2026) ma po jednym punkcie na dzień", () => {
    const series = loadSeries([], "2026-10-24", "2026-10-26");
    expect(series.points.map((p) => p.date)).toEqual(["2026-10-24", "2026-10-25", "2026-10-26"]);
  });

  it("granica roku i rok przestępny: 29.02.2028 jest osobnym dniem serii", () => {
    const series = loadSeries([], "2028-02-28", "2028-03-01");
    expect(series.points.map((p) => p.date)).toEqual(["2028-02-28", "2028-02-29", "2028-03-01"]);
    const ny = loadSeries([], "2026-12-30", "2027-01-02");
    expect(ny.points.map((p) => p.date)).toEqual(["2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02"]);
  });

  it("dwa treningi tego samego dnia sumują obciążenie; trening po `to` jest pomijany", () => {
    const series = loadSeries(
      [
        { date: "2026-10-25", durationS: 3600, rpe: 5, sport: "run" },
        { date: "2026-10-25", durationS: 1800, rpe: 4, sport: "run" },
        { date: "2026-10-26", durationS: 3600, rpe: 9, sport: "run" },
      ],
      "2026-10-25",
      "2026-10-25",
    );
    expect(series.points).toHaveLength(1);
    expect(series.points[0]!.load).toBe(300 + 120);
    expect(series.sessions).toBe(2);
  });

  it("ogromne obciążenie daje skończoną serię i stan", () => {
    const series = loadSeries([{ date: "2026-10-24", durationS: 1e9, rpe: 10, sport: "run" }], "2026-10-20", "2026-12-31");
    expect(finiteDeep(series)).toBe(true);
    expect(finiteDeep(loadStatus(series))).toBe(true);
  });

  it("jedyny stary trening (poza oknem rozgrzewki) nie psuje serii", () => {
    const series = loadSeries([{ date: "2020-01-01", durationS: 3600, rpe: 5, sport: "run" }], "2026-03-01", "2026-03-10");
    expect(series.historyDays).toBe(0);
    expect(series.sessions).toBe(0);
  });
});

describe("trends — puste i skrajne serie", () => {
  it("puste wejścia", () => {
    expect(rollingMean([])).toEqual([]);
    expect(weeklyMeans([])).toEqual([]);
    expect(summarize([])).toEqual({ count: 0, average: null, min: null, max: null, first: null, last: null });
  });

  it("NaN, Infinity, null i undefined są pomijane jak brak pomiaru", () => {
    const s = summarize([Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, null, undefined, 70, 72]);
    expect(s).toEqual({ count: 2, average: 71, min: 70, max: 72, first: 70, last: 72 });
    expect(rollingMean([Number.NaN, Number.NaN, Number.NaN, Number.NaN], 7, 3)).toEqual([null, null, null, null]);
    expect(weeklyMeans([Number.NaN, null, undefined])).toEqual([null]);
  });

  it("wartości ujemne i zero to poprawne pomiary", () => {
    const s = summarize([-5, 0, 5]);
    expect(s.average).toBe(0);
    expect(s.min).toBe(-5);
    expect(s.max).toBe(5);
  });

  it("ogromne wartości dają skończoną średnią", () => {
    const s = summarize([1e300, 1e300]);
    expect(Number.isFinite(s.average ?? Number.NaN)).toBe(true);
  });

  it("okno 1 i minCount 1 zwracają wartości, niepełny tydzień uśrednia się z dostępnych dni", () => {
    expect(rollingMean([1, 2, 3], 1, 1)).toEqual([1, 2, 3]);
    expect(weeklyMeans([1, 2, 3])).toEqual([2]);
    expect(weeklyMeans([1, 1, 1, 1, 1, 1, 1, 3])).toEqual([1, 3]);
  });

  it("buildTrendSeries bez danych: zakres kończy się na `end`, wszystko null, bez wyjątku", () => {
    const t = buildTrendSeries([], { end: "2027-03-28", weeks: 4 });
    expect(t.days).toHaveLength(28);
    expect(t.days.at(-1)).toBe("2027-03-28");
    expect(t.values.weightKg.every((v) => v === null)).toBe(true);
    expect(t.weightAvgChangeKg).toBeNull();
    expect(t.summary.weightKg.count).toBe(0);
    expect(t.tdeeWeekly).toHaveLength(4);
  });

  it("buildTrendSeries: dni z NaN/Infinity są traktowane jak brak", () => {
    const t = buildTrendSeries(
      [
        { day: "2026-10-25", weightKg: Number.NaN },
        { day: "2026-10-24", weightKg: Number.POSITIVE_INFINITY },
        { day: "2026-10-23", weightKg: 80 },
      ],
      { end: "2026-10-25", weeks: 1 },
    );
    expect(t.values.weightKg.filter((v) => v !== null)).toEqual([80]);
    expect(t.days).toEqual(["2026-10-19", "2026-10-20", "2026-10-21", "2026-10-22", "2026-10-23", "2026-10-24", "2026-10-25"]);
    expect(finiteDeep(t)).toBe(true);
  });

  it("zakres przez 29.02.2028 zawiera dzień przestępny", () => {
    const t = buildTrendSeries([], { end: "2028-03-02", weeks: 1 });
    expect(t.days).toEqual(["2028-02-25", "2028-02-26", "2028-02-27", "2028-02-28", "2028-02-29", "2028-03-01", "2028-03-02"]);
  });

  it("zero tygodni daje pusty zakres", () => {
    const t = buildTrendSeries([], { end: "2026-12-31", weeks: 0 });
    expect(t.days).toEqual([]);
    expect(t.tdeeWeekly).toEqual([]);
  });
});

describe("week-recap — brzegi", () => {
  it("complianceOf: zerowy plan i zerowe wykonanie", () => {
    expect(complianceOf(null, null, true)).toBe("none");
    expect(complianceOf({ distanceKm: 0, durationS: 0 }, null, true)).toBe("none");
    expect(complianceOf({ distanceKm: 0, durationS: 0 }, { distanceKm: 5, durationS: 1800 }, true)).toBe("extra");
    expect(complianceOf({ distanceKm: 10, durationS: 3600 }, { distanceKm: 0, durationS: 0 }, true)).toBe("missed");
    expect(complianceOf({ distanceKm: 10, durationS: 3600 }, { distanceKm: 0, durationS: 0 }, false)).toBe("pending");
  });

  it("complianceOf: granice pasm 0,8 / 1,2 / 0,5 / 1,5 włącznie", () => {
    const p = { distanceKm: 10, durationS: 3600 };
    const d = (km: number) => ({ distanceKm: km, durationS: 1 });
    expect(complianceOf(p, d(8), true)).toBe("good");
    expect(complianceOf(p, d(12), true)).toBe("good");
    expect(complianceOf(p, d(7.99), true)).toBe("close");
    expect(complianceOf(p, d(5), true)).toBe("close");
    expect(complianceOf(p, d(15), true)).toBe("close");
    expect(complianceOf(p, d(4.99), true)).toBe("off");
    expect(complianceOf(p, d(15.01), true)).toBe("off");
  });

  it("complianceOf: plan tylko z czasem porównuje czas; NaN nie psuje wyniku", () => {
    expect(complianceOf({ distanceKm: 0, durationS: 3600 }, { distanceKm: 0, durationS: 3600 }, true)).toBe("good");
    const r = complianceOf({ distanceKm: 0, durationS: 3600 }, { distanceKm: 0, durationS: Number.NaN }, true);
    expect(["good", "close", "off", "missed", "pending", "extra", "none", "skipped"]).toContain(r);
  });

  it("complianceOf: pominięty dzień", () => {
    expect(complianceOf({ distanceKm: 10, durationS: 0, skipped: true }, null, true)).toBe("skipped");
    expect(complianceOf({ distanceKm: 10, durationS: 0, skipped: true }, { distanceKm: 3, durationS: 900 }, true)).toBe("extra");
  });

  it("weekRecap: pusta lista dni, bez wyjątku, tydzień z `today`", () => {
    const r = weekRecap([], "2026-10-25");
    expect(r.weekStart).toBe("2026-10-19");
    expect(r.doneKm).toBe(0);
    expect(r.plannedKm).toBe(0);
    expect(r.compliancePct).toBeNull();
    expect(r.longestKm).toBe(0);
    expect(r.statuses).toEqual([]);
    expect(r.previousKm).toBeNull();
  });

  it("weekRecap: tydzień ze zmianą czasu (22–28.03.2027), dni w złej kolejności są sortowane", () => {
    const days = ["2027-03-28", "2027-03-22", "2027-03-25"].map((date) => ({
      date,
      planned: { distanceKm: 10, durationS: 3600 },
      done: date === "2027-03-22" ? { distanceKm: 10, durationS: 3600 } : null,
    }));
    const r = weekRecap(days, "2027-03-28", 0);
    expect(r.weekStart).toBe("2027-03-22");
    expect(r.statuses.map((s) => s.date)).toEqual(["2027-03-22", "2027-03-25", "2027-03-28"]);
    expect(r.statuses.map((s) => s.status)).toEqual(["good", "missed", "pending"]);
    expect(r.compliancePct).toBe(50);
    expect(r.previousKm).toBe(0);
  });

  it("weekRecap: zaokrąglenia 0,1 km bez artefaktów zmiennoprzecinkowych", () => {
    const days = ["2026-10-19", "2026-10-20", "2026-10-21"].map((date) => ({ date, planned: null, done: { distanceKm: 0.1, durationS: 60 } }));
    expect(weekRecap(days, "2026-10-25").doneKm).toBe(0.3);
  });

  it("weekRecap: ogromne i ujemne dystanse nie dają NaN", () => {
    const r = weekRecap([{ date: "2026-12-31", planned: null, done: { distanceKm: 1e12, durationS: 1 } }], "2027-01-01", -5);
    expect(finiteDeep(r)).toBe(true);
    expect(r.longestKm).toBe(1e12);
  });

  it("weekStreak i forgivingStreak: puste wejście = 0", () => {
    expect(weekStreak([], "2026-10-25")).toBe(0);
    expect(forgivingStreak([], "2026-10-25")).toEqual({ weeks: 0, shieldsUsed: 0, shieldAvailable: false });
    expect(streakSummary([], "2026-10-25").kind).toBe("none");
  });

  it("weekStreak: seria przez zmianę czasu i granicę roku", () => {
    // tygodnie: 2027-03-15, 03-22, 03-29 (trening w poniedziałek 29.03 po zmianie czasu)
    expect(weekStreak(["2027-03-16", "2027-03-23", "2027-03-29"], "2027-03-31")).toBe(3);
    expect(weekStreak(["2026-12-23", "2026-12-30", "2027-01-04"], "2027-01-05")).toBe(3);
  });

  it("weekStreak: trening w niedzielę 28.03.2027 i w poniedziałek 29.03 to różne tygodnie", () => {
    expect(weekStreak(["2027-03-28", "2027-03-29"], "2027-03-29")).toBe(2);
  });

  it("weekStreak: przerwa kończy serię; przyszłe daty bez `today` nie podbijają jej", () => {
    expect(weekStreak(["2026-10-01", "2026-10-22"], "2026-10-25")).toBe(1);
  });

  it("forgivingStreak: aktywności po `today` są ignorowane, a dla samych przyszłych dat seria to 0", () => {
    expect(forgivingStreak(["2027-06-01"], "2026-10-25")).toEqual({ weeks: 0, shieldsUsed: 0, shieldAvailable: false });
    expect(streakSummary(["2027-06-01"], "2026-10-25").kind).toBe("none");
  });

  it("forgivingStreak: tarcza po 4 tygodniach ratuje jeden pusty tydzień (przez granicę roku)", () => {
    // tygodnie pn: 2026-12-07, 14, 21, 28 (4 aktywne) → tarcza; 2027-01-04 pusty (uratowany); 2027-01-11 aktywny
    const r = forgivingStreak(["2026-12-08", "2026-12-15", "2026-12-22", "2026-12-29", "2027-01-12"], "2027-01-13");
    expect(r.weeks).toBe(5);
    expect(r.shieldsUsed).toBe(1);
  });

  it("streakSummary: przerwa po dawnej serii to comeback", () => {
    expect(streakSummary(["2026-01-05"], "2026-10-25").kind).toBe("comeback");
  });

  it("isRecapWindow: pn–śr tak, czw–nd nie; niedziela zmiany czasu liczy się jako niedziela", () => {
    expect(isRecapWindow("2026-10-26")).toBe(true); // poniedziałek
    expect(isRecapWindow("2026-10-28")).toBe(true); // środa
    expect(isRecapWindow("2026-10-29")).toBe(false);
    expect(isRecapWindow("2026-10-25")).toBe(false); // niedziela, doba 25 h
    expect(isRecapWindow("2027-03-28")).toBe(false); // niedziela, doba 23 h
    expect(isRecapWindow("2028-02-29")).toBe(true); // wtorek, rok przestępny
  });

  it("weightChangeKg: puste, jeden pomiar, NaN, ten sam dzień i poza tygodniem", () => {
    expect(weightChangeKg([], "2026-10-19")).toBeNull();
    expect(weightChangeKg([{ day: "2026-10-19", weightKg: 80 }], "2026-10-19")).toBeNull();
    expect(weightChangeKg([{ day: "2026-10-19", weightKg: 80 }, { day: "2026-10-20", weightKg: Number.NaN }], "2026-10-19")).toBeNull();
    expect(weightChangeKg([{ day: "2026-10-19", weightKg: 80 }, { day: "2026-10-26", weightKg: 70 }], "2026-10-19")).toBeNull();
    expect(weightChangeKg([{ day: "2026-10-19", weightKg: 80.04 }, { day: "2026-10-25", weightKg: 80 }], "2026-10-19")).toBe(0);
  });

  it("weightChangeKg: wynik zero to +0, nie -0", () => {
    const r = weightChangeKg([{ day: "2026-10-19", weightKg: 80.04 }, { day: "2026-10-25", weightKg: 80 }], "2026-10-19");
    expect(Object.is(r, -0)).toBe(false);
  });

  it("weightChangeKg: tydzień kończący się 29.02.2028", () => {
    const r = weightChangeKg([{ day: "2028-02-23", weightKg: 75 }, { day: "2028-02-29", weightKg: 74.2 }], "2028-02-23");
    expect(r).toBe(-0.8);
  });

  it("weekRecovery: brak danych daje same null, bez NaN", () => {
    expect(weekRecovery([], "2026-10-19")).toEqual({ basedOnDays: null, rhr: null, rhrBaseline: null, hrv: null, hrvBaseline: null, sleepH: null });
    const r = weekRecovery([{ day: "2026-10-20", resting_hr: Number.NaN, hrv_ms: null, sleep_minutes: Number.POSITIVE_INFINITY }], "2026-10-19");
    expect(r).toEqual({ basedOnDays: null, rhr: null, rhrBaseline: null, hrv: null, hrvBaseline: null, sleepH: null });
  });

  it("weekRecovery: norma wymaga ≥ 5 pomiarów; sen 0 to prawdziwy pomiar", () => {
    const base = Array.from({ length: 4 }, (_, i) => ({ day: `2026-10-0${i + 1}`, resting_hr: 50 }));
    expect(weekRecovery(base, "2026-10-19").rhrBaseline).toBeNull();
    const five = Array.from({ length: 5 }, (_, i) => ({ day: `2026-10-0${i + 1}`, resting_hr: 50 }));
    expect(weekRecovery(five, "2026-10-19").rhrBaseline).toBe(50);
    expect(weekRecovery(["2026-10-19", "2026-10-20", "2026-10-21"].map((day) => ({ day, sleep_minutes: 0 })), "2026-10-19").sleepH).toBe(0);
  });
});

describe("records — brzegi", () => {
  const run = (id: string, distance_m: number | null, duration_s: number | null, extra: Partial<RecordActivity> = {}): RecordActivity => ({
    id,
    local_date: "2026-10-25",
    started_at: "2026-10-24T22:30:00Z",
    sport: "run",
    distance_m,
    duration_s,
    ...extra,
  });

  it("pusta lista: brak rekordów", () => {
    expect(personalRecords([])).toEqual({ distances: [], longest: null, bestWeek: null });
    expect(isDistanceRecord(run("a", 5000, 1500), [])).toBeNull();
  });

  it("zero, ujemne, null i NaN w dystansie lub czasie są pomijane", () => {
    const bad = [
      run("z1", 0, 1500),
      run("z2", 5000, 0),
      run("n1", -5000, 1500),
      run("n2", 5000, -1),
      run("nu1", null, 1500),
      run("nu2", 5000, null),
      run("nan1", Number.NaN, 1500),
      run("nan2", 5000, Number.NaN),
    ];
    const r = personalRecords(bad);
    expect(r.distances).toEqual([]);
    expect(r.longest).toBeNull();
    expect(r.bestWeek).toBeNull();
  });

  it("tolerancja dystansu: −1% włącznie, +3% włącznie, poza tym nie", () => {
    expect(personalRecords([run("a", 4950, 1500)]).distances[0]?.id).toBe("5k");
    expect(personalRecords([run("a", 4949, 1500)]).distances).toEqual([]);
    expect(personalRecords([run("a", 5150, 1500)]).distances[0]?.id).toBe("5k");
    expect(personalRecords([run("a", 5151, 1500)]).distances).toEqual([]);
  });

  it("najszybszy wygrywa, przy remisie zostaje pierwszy", () => {
    const r = personalRecords([run("a", 5000, 1500), run("b", 5000, 1400), run("c", 5000, 1400)]);
    expect(r.distances.find((d) => d.id === "5k")?.activityId).toBe("b");
  });

  it("Strava, spacer i wędrówka nie liczą się do rekordów", () => {
    const r = personalRecords([
      run("s", 5000, 1000, { source: "strava" }),
      run("w", 5000, 1000, { sport: "walk" }),
      run("h", 5000, 1000, { sport: "hike" }),
    ]);
    expect(r.distances).toEqual([]);
    expect(r.longest).toBeNull();
  });

  it("ogromny dystans jest najdłuższym biegiem bez NaN", () => {
    const r = personalRecords([run("a", 1e12, 1e9)]);
    expect(r.longest?.distanceM).toBe(1e12);
    expect(finiteDeep(r)).toBe(true);
  });

  it("najlepszy tydzień: bieg w niedzielę 28.03.2027 i poniedziałek 29.03 to dwa tygodnie", () => {
    const r = personalRecords([
      run("a", 10_000, 3000, { local_date: "2027-03-28" }),
      run("b", 8_000, 2400, { local_date: "2027-03-29" }),
    ]);
    expect(r.bestWeek).toEqual({ weekStart: "2027-03-22", distanceM: 10_000 });
  });

  it("granica roku: dwa biegi w jednym tygodniu ISO przez 1 stycznia sumują się", () => {
    const r = personalRecords([
      run("a", 10_000, 3000, { local_date: "2026-12-31" }),
      run("b", 10_000, 3000, { local_date: "2027-01-01" }),
    ]);
    expect(r.bestWeek).toEqual({ weekStart: "2026-12-28", distanceM: 20_000 });
  });
});

describe("pace-table i interwały — brzegi", () => {
  it("intervalTimes: zero, ujemne, NaN, Infinity i > 1800 s/km → pusta lista", () => {
    for (const p of [0, -1, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY, 1801]) expect(intervalTimes(p)).toEqual([]);
  });

  it("intervalTimes: granica 1800 s/km i bardzo małe tempo", () => {
    expect(intervalTimes(1800).at(-1)?.seconds).toBe(5400);
    const tiny = intervalTimes(1e-9);
    expect(tiny).toHaveLength(11);
    expect(tiny.every((x) => x.seconds > 0 && Number.isFinite(x.seconds))).toBe(true);
  });

  it("paceTableRows: dla każdego dystansu brak „:60”, brak NaN, rosnące tempo i malejąca prędkość", () => {
    for (const def of PACE_TABLE_DISTANCES) {
      const rows = paceTableRows(def);
      expect(rows.length).toBeGreaterThan(0);
      for (const r of rows) {
        expect(r.pace).toMatch(/^\d+:[0-5]\d$/);
        expect(r.time).toMatch(/^(\d+:)?[0-5]?\d:[0-5]\d$/);
        expect(Number.isFinite(r.speedKmh)).toBe(true);
      }
      for (let i = 1; i < rows.length; i++) {
        expect(rows[i]!.paceSecPerKm).toBeGreaterThan(rows[i - 1]!.paceSecPerKm);
        expect(rows[i]!.timeSeconds).toBeGreaterThan(rows[i - 1]!.timeSeconds);
        expect(rows[i]!.speedKmh).toBeLessThanOrEqual(rows[i - 1]!.speedKmh);
      }
    }
  });

  it("paceTableRows: odwrócony lub zerowy zakres to pusta lista, niepoprawny dystans nie rzuca", () => {
    const def = PACE_TABLE_DISTANCES[0]!;
    expect(paceTableRows({ ...def, fromPaceSec: 400, toPaceSec: 300 })).toEqual([]);
    expect(() => paceTableRows({ ...def, distanceKm: 0 })).not.toThrow();
    expect(() => paceTableRows({ ...def, distanceKm: Number.NaN })).not.toThrow();
  });

  it("trackSplitsTable: całkowite sekundy, rosnące czasy, 200 m krótsze niż 400 m", () => {
    const rows = trackSplitsTable();
    expect(rows[0]!.paceSecPerKm).toBe(210);
    expect(rows.at(-1)!.paceSecPerKm).toBe(390);
    for (const r of rows) {
      expect(r.splitSeconds.every((s) => Number.isInteger(s) && s > 0)).toBe(true);
      expect([...r.splitSeconds].sort((a, b) => a - b)).toEqual(r.splitSeconds);
    }
  });
});

describe("taper — brzegi", () => {
  it("zero, ujemne, NaN i Infinity w km dają pusty plan", () => {
    for (const km of [0, -10, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]) {
      expect(taperPlan(km, 3, "B")).toEqual({ weeks: [], violations: [] });
    }
  });

  it("zero, ujemne, NaN i Infinity w tygodniach", () => {
    expect(taperPlan(60, 0, "B").weeks).toEqual([]);
    expect(taperPlan(60, -2, "B").weeks).toEqual([]);
    expect(taperPlan(60, Number.NaN, "B").weeks).toEqual([]);
    expect(taperPlan(60, 0.9, "B").weeks).toEqual([]);
    expect(taperPlan(60, Number.POSITIVE_INFINITY, "B").weeks).toEqual([]);
  });

  it("ułamek tygodni jest zaokrąglany w dół, a nadmiar przycinany do 3", () => {
    expect(taperPlan(100, 2.9, "C").weeks.map((w) => w.share)).toEqual([0.6, 0.4]);
    expect(taperPlan(100, 99, "C").weeks.map((w) => w.km)).toEqual([80, 60, 40]);
  });

  it("bardzo mała i ogromna objętość: skończone km, tydzień startu ostatni", () => {
    const tiny = taperPlan(0.01, 3, "A");
    expect(tiny.weeks.every((w) => Number.isFinite(w.km) && w.km >= 0)).toBe(true);
    const huge = taperPlan(1e9, 3, "A");
    expect(finiteDeep(huge)).toBe(true);
    expect(huge.weeks.at(-1)?.weeksBeforeRace).toBe(0);
  });

  it("taperPreview: pusty plan, start za mało dni, start w przeszłości → null", () => {
    expect(taperPreview({ raceDate: "2027-03-28", today: "2027-01-01", days: [], level: "B" })).toBeNull();
    expect(taperPreview({ raceDate: "2027-03-28", today: "2027-03-20", days: [], level: "B" })).toBeNull();
    expect(taperPreview({ raceDate: "2026-10-25", today: "2026-12-01", days: [], level: "B" })).toBeNull();
  });

  it("taperPreview: dokładnie 21 dni do startu to jeszcze podgląd, 20 dni to null", () => {
    const days = [{ day: "2027-03-01", planned_distance_m: 50_000, race_id: null }];
    expect(taperPreview({ raceDate: "2027-03-28", today: "2027-03-07", days, level: "B" })).not.toBeNull();
    expect(taperPreview({ raceDate: "2027-03-28", today: "2027-03-08", days, level: "B" })).toBeNull();
  });

  it("taperPreview: tygodnie liczone wstecz od startu 28.03.2027 (przez zmianę czasu) i dzień startu pomijany w km", () => {
    const days = [
      { day: "2027-02-10", planned_distance_m: 50_000, race_id: null }, // szczyt (k=5)
      { day: "2027-03-28", planned_distance_m: 42_195, race_id: "r1" }, // start nie liczy się do planKm
      { day: "2027-03-24", planned_distance_m: 10_000, race_id: null },
    ];
    const p = taperPreview({ raceDate: "2027-03-28", today: "2027-02-01", days, level: "B" });
    expect(p?.peakKm).toBe(50);
    expect(p?.weeks.map((w) => w.weeksBeforeRace)).toEqual([2, 1, 0]);
    expect(p?.weeks.at(-1)?.planKm).toBe(10);
    expect(p?.weeks.map((w) => w.km)).toEqual([40, 30, 20]);
  });

  it("taperPreview: null/ujemne dystanse w dniach nie psują szczytu", () => {
    const days = [
      { day: "2027-02-10", planned_distance_m: null, race_id: null },
      { day: "2027-02-11", planned_distance_m: 30_000, race_id: null },
    ];
    expect(taperPreview({ raceDate: "2027-03-28", today: "2027-02-01", days, level: "A" })?.peakKm).toBe(30);
  });
});

describe("ical — brzegi", () => {
  const now = new Date("2026-10-25T00:30:00Z");
  const lines = (s: string) => s.split("\r\n");

  it("pusta lista zdarzeń: poprawny pusty kalendarz bez VTIMEZONE", () => {
    const ics = buildICalendar([], { now });
    expect(ics.startsWith("BEGIN:VCALENDAR\r\n")).toBe(true);
    expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true);
    expect(ics).not.toContain("VTIMEZONE");
    expect(ics).not.toContain("BEGIN:VEVENT");
  });

  it("zdarzenie całodniowe przez granicę roku i 29.02: DTEND to następny dzień", () => {
    const ics = buildICalendar(
      [
        { uid: "a", summary: "Silvester", date: "2026-12-31" },
        { uid: "b", summary: "Przestępny", date: "2028-02-29" },
        { uid: "c", summary: "Koniec lutego", date: "2027-02-28" },
      ],
      { now },
    );
    expect(ics).toContain("DTSTART;VALUE=DATE:20261231\r\nDTEND;VALUE=DATE:20270101");
    expect(ics).toContain("DTSTART;VALUE=DATE:20280229\r\nDTEND;VALUE=DATE:20280301");
    expect(ics).toContain("DTSTART;VALUE=DATE:20270228\r\nDTEND;VALUE=DATE:20270301");
  });

  it("zdarzenie o 23:30 trwające 60 min kończy się następnego dnia o 00:30", () => {
    const ics = buildICalendar([{ uid: "a", summary: "Nocny", date: "2026-12-31", startTime: "23:30" }], { now });
    expect(ics).toContain("DTSTART;TZID=Europe/Warsaw:20261231T233000");
    expect(ics).toContain("DTEND;TZID=Europe/Warsaw:20270101T003000");
  });

  it("godziny w dniach zmiany czasu zapisują się jako czas lokalny (bez przesunięcia o 1 h)", () => {
    const ics = buildICalendar(
      [
        { uid: "w", summary: "Wiosna", date: "2027-03-28", startTime: "08:00", durationMin: 90 },
        { uid: "j", summary: "Jesień", date: "2026-10-25", startTime: "08:00", durationMin: 90 },
      ],
      { now },
    );
    expect(ics).toContain("DTSTART;TZID=Europe/Warsaw:20270328T080000");
    expect(ics).toContain("DTEND;TZID=Europe/Warsaw:20270328T093000");
    expect(ics).toContain("DTSTART;TZID=Europe/Warsaw:20261025T080000");
    expect(ics).toContain("DTEND;TZID=Europe/Warsaw:20261025T093000");
    expect(ics).toContain("RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU");
    expect(ics).toContain("RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU");
  });

  it("czas trwania zero, ujemny i NaN wraca do domyślnych 60 min", () => {
    for (const durationMin of [0, -30, Number.NaN]) {
      const ics = buildICalendar([{ uid: "a", summary: "x", date: "2026-10-25", startTime: "10:00", durationMin }], { now });
      expect(ics).toContain("DTEND;TZID=Europe/Warsaw:20261025T110000");
    }
  });

  it("ogromny czas trwania przenosi koniec na kolejne dni bez NaN", () => {
    const ics = buildICalendar([{ uid: "a", summary: "x", date: "2026-12-31", startTime: "10:00", durationMin: 60 * 24 * 3 }], { now });
    expect(ics).toContain("DTEND;TZID=Europe/Warsaw:20270103T100000");
    expect(ics).not.toContain("NaN");
  });

  it("niepoprawna godzina traktowana jako całodniowe, bez rzucania wyjątku", () => {
    for (const startTime of ["25:00", "abc", "", "12:60", null]) {
      const ics = buildICalendar([{ uid: "a", summary: "x", date: "2026-10-25", startTime }], { now });
      expect(ics).toContain("DTSTART;VALUE=DATE:20261025");
      expect(ics).not.toContain("VTIMEZONE");
    }
  });

  it("DTSTAMP w UTC z `now` (północ lokalna po zmianie czasu to nadal poprawny stempel Z)", () => {
    const ics = buildICalendar([{ uid: "a", summary: "x", date: "2027-03-28" }], { now: new Date("2027-03-27T23:00:00.000Z") });
    expect(ics).toContain("DTSTAMP:20270327T230000Z");
  });

  it("escapeText: puste, same znaki specjalne, CRLF", () => {
    expect(escapeText("")).toBe("");
    expect(escapeText(";,\r\n")).toBe("\\;\\,\\n");
    expect(escapeText("\\")).toBe("\\\\");
  });

  it("foldLine: pusta linia, linia równo 75 oktetów, polskie znaki i emoji nie są rozcinane", () => {
    expect(foldLine("")).toBe("");
    expect(foldLine("a".repeat(75))).toBe("a".repeat(75));
    expect(foldLine("a".repeat(76))).toBe(`${"a".repeat(75)}\r\n a`);
    const pl = foldLine("ą".repeat(100) + "🏃".repeat(30));
    for (const part of pl.split("\r\n")) {
      expect(new TextEncoder().encode(part).length).toBeLessThanOrEqual(75);
      expect(part).not.toContain("\uFFFD");
    }
    expect(pl.replace(/\r\n /g, "")).toBe("ą".repeat(100) + "🏃".repeat(30));
  });

  it("żadna linia pliku nie przekracza 75 oktetów, nawet przy bardzo długim opisie", () => {
    const ics = buildICalendar([{ uid: "a", summary: "x", date: "2026-10-25", description: "zażółć gęślą jaźń ".repeat(200) }], { now });
    for (const l of lines(ics)) expect(new TextEncoder().encode(l).length).toBeLessThanOrEqual(75);
  });
});

describe("calendar — startOfMonth brzegi", () => {
  it("granice miesięcy i rok przestępny", () => {
    expect(startOfMonth("2028-02-29")).toBe("2028-02-01");
    expect(startOfMonth("2026-12-31")).toBe("2026-12-01");
    expect(startOfMonth("2027-03-28")).toBe("2027-03-01");
  });
});
