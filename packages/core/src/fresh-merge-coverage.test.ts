// Uzupełnienie testów po świeżo scalonych PR-ach (#1105, #1149, #1152, #1153, #1154, #1217, #1221): przypadki brzegowe.
import { describe, expect, it } from "vitest";
import { parseManualDuration } from "./activity-format";
import { parseXmlTime } from "./activity-model";
import { parseTcx } from "./activity-tcx";
import { GLOSSARY } from "./glossary";
import { volumeVariants } from "./group-session";
import { shoeReplacementForecast, shoeSummary } from "./shoes";
import { startCountdown } from "./start-countdown";

const Z = Date.UTC(2026, 10, 2, 6, 30, 0);

describe("parseTcx — czas bez strefy i z przesunięciem (#1149)", () => {
  const pts = (hour: string, suffix: string) =>
    [0, 1, 2]
      .map((i) => `<Trackpoint><Time>2026-11-02T${hour}:30:0${i}${suffix}</Time><Position><LatitudeDegrees>52.2</LatitudeDegrees><LongitudeDegrees>21.0</LongitudeDegrees></Position></Trackpoint>`)
      .join("");
  const doc = (start: string, points: string) =>
    `<TrainingCenterDatabase><Activities><Activity Sport="Running"><Lap StartTime="${start}"><Track>${points}</Track></Lap></Activity></Activities></TrainingCenterDatabase>`;

  it("czas bez strefy w punktach i w StartTime to UTC", () => {
    const a = parseTcx(doc("2026-11-02T06:30:00", pts("06", "")));
    expect(a.startedAt).toBe("2026-11-02T06:30:00.000Z");
    expect(a.samples).toHaveLength(3);
  });
  it("przesunięcie +0100 bez dwukropka jest czytane jak z dwukropkiem", () => {
    const a = parseTcx(doc("2026-11-02T07:30:00+0100", pts("07", "+0100")));
    expect(a.startedAt).toBe("2026-11-02T06:30:00.000Z");
  });
});

describe("parseXmlTime — brzegi (#1149)", () => {
  it("małe z, białe znaki, ułamek z przesunięciem", () => {
    expect(parseXmlTime("2026-11-02T06:30:00z")).toBe(Z);
    expect(parseXmlTime("  2026-11-02T06:30:00Z  ")).toBe(Z);
    expect(parseXmlTime("2026-11-02T07:30:00.250+01:00")).toBe(Z + 250);
  });
  it("przesunięcie ujemne z dwukropkiem", () => {
    expect(parseXmlTime("2026-11-02T01:30:00-05:00")).toBe(Z);
  });
});

describe("shoeReplacementForecast — granica 520 tygodni (#1154)", () => {
  it("dokładnie 10 lat jeszcze jest prognozą, odrobinę więcej to null", () => {
    expect(shoeReplacementForecast({ currentKm: 0, weeklyKm: 1, limitKm: 520, today: "2027-01-01" })).not.toBeNull();
    expect(shoeReplacementForecast({ currentKm: 0, weeklyKm: 1, limitKm: 521, today: "2027-01-01" })).toBeNull();
  });
});

describe("shoeSummary — uszkodzone dane (#1153)", () => {
  const shoe = { id: "s", initial_distance_m: 100_000, limit_distance_m: 650_000, status: "active" as const };
  it("-Infinity i ujemny przebieg liczy jak 0", () => {
    expect(shoeSummary({ ...shoe, initial_distance_m: -Infinity }, -5).distanceM).toBe(0);
  });
  it("poprawne wartości są sumowane bez zmian", () => {
    expect(shoeSummary(shoe, 50_000).distanceM).toBe(150_000);
  });
});

describe("volumeVariants — wartości nieskończone (#1152)", () => {
  const w = { reps: 5, distanceM: 1000, zone: "T10K" as const, restS: 90 };
  it("dystans lub przerwa Infinity/NaN → null", () => {
    expect(volumeVariants({ ...w, distanceM: Infinity })).toBeNull();
    expect(volumeVariants({ ...w, restS: Infinity })).toBeNull();
    expect(volumeVariants({ ...w, restS: NaN })).toBeNull();
  });
});

describe("startCountdown — tygodnie i dni (#1105)", () => {
  it("6 dni to 0 tygodni, 7 dni to 1 tydzień", () => {
    expect(startCountdown("2026-12-01", "2026-12-07")).toEqual({ status: "future", totalDays: 6, weeks: 0, days: 6 });
    expect(startCountdown("2026-12-01", "2026-12-08")).toEqual({ status: "future", totalDays: 7, weeks: 1, days: 0 });
  });
  it("pusta data dzisiejsza → null", () => {
    expect(startCountdown("", "2027-01-01")).toBeNull();
  });
});

describe("parseManualDuration — brzegi (#1221)", () => {
  it("zero, liczba ujemna i 60 sekund/minut to błąd", () => {
    expect(parseManualDuration("0")).toEqual({ error: "invalid" });
    expect(parseManualDuration("-5")).toEqual({ error: "invalid" });
    expect(parseManualDuration("4:60")).toEqual({ error: "invalid" });
    expect(parseManualDuration("1:60:00")).toEqual({ error: "invalid" });
  });
  it("białe znaki wokół są ignorowane", () => {
    expect(parseManualDuration(" 52:30 ")).toEqual({ seconds: 3150 });
  });
  it("48:00:01 to za długo", () => {
    expect(parseManualDuration("48:00:01")).toEqual({ error: "tooLong" });
  });
});

describe("glossary — Naismith i punkt odżywczy (#1217)", () => {
  it("definicja Naismitha podaje stałe (5 km/h, 600 m)", () => {
    const def = GLOSSARY.find((g) => g.term === "Reguła Naismitha")?.definition ?? "";
    expect(def).toContain("5 km/h");
    expect(def).toContain("600 m");
  });
  it("hasło punktu odżywczego wspomina limit czasu", () => {
    const def = GLOSSARY.find((g) => g.term === "Punkt odżywczy (bufet)")?.definition ?? "";
    expect(def).toMatch(/limit/i);
  });
});
