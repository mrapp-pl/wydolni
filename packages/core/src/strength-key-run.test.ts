import { describe, expect, it } from "vitest";
import { isHeavyPlannedSession, isHeavyStrengthSession, STRENGTH_KEY_RUN_RULES, strengthBeforeKeyRun, strengthDaysFromLogs, strengthReadinessHint, type StrengthDay } from "./strength-key-run";
import { trendsObservations, weekObservations } from "./week-observations";

const sets = (n: number, rir: number | null, done = true) => Array.from({ length: n }, () => ({ done, rir }));
const TODAY = "2026-12-13"; // niedziela
// akcent: długi bieg (≥ 75 min) albo RPE ≥ 7 przez ≥ 30 min
const longRun = (date: string) => ({ date, durationMin: 90, distanceKm: 18 });
const easyRun = (date: string) => ({ date, durationMin: 40, distanceKm: 7, rpe: 4 });
const heavy = (date: string): StrengthDay => ({ date, heavy: true });

describe("isHeavyStrengthSession", () => {
  it("ciężka: co najmniej 8 zrobionych serii z RIR ≤ 2", () => {
    expect(isHeavyStrengthSession(sets(8, 2))).toBe(true);
    expect(isHeavyStrengthSession([...sets(4, 0), ...sets(4, 1)])).toBe(true);
  });

  it("lekka: za mało serii, RIR 3+, serie niezrobione", () => {
    expect(isHeavyStrengthSession(sets(7, 1))).toBe(false);
    expect(isHeavyStrengthSession(sets(12, 3))).toBe(false);
    expect(isHeavyStrengthSession(sets(10, 1, false))).toBe(false);
  });

  it("brak RIR w serii (bez planu) = nie ciężka — RIR z planu dokłada strengthDaysFromLogs", () => {
    expect(isHeavyStrengthSession(sets(12, null))).toBe(false);
    expect(isHeavyStrengthSession([...sets(7, 2), ...sets(5, null)])).toBe(false);
  });

  it("progi są w jednym obiekcie", () => {
    expect(STRENGTH_KEY_RUN_RULES).toMatchObject({ heavyMinSets: 8, heavyMaxRir: 2, windowDays: 7, minClashes: 2 });
  });
});

describe("strengthDaysFromLogs", () => {
  it("łączy ćwiczenia z jednego dnia (Europe/Warsaw) i pomija zapisy bez zrobionej serii", () => {
    const days = strengthDaysFromLogs([
      { loggedAt: "2026-12-10T17:00:00Z", sets: sets(4, 1) },
      { loggedAt: "2026-12-10T18:00:00Z", sets: sets(4, 2) },
      // 23:30 UTC 11.12 = 00:30 12.12 w Warszawie
      { loggedAt: "2026-12-11T23:30:00Z", sets: sets(3, 1) },
      { loggedAt: "2026-12-09T10:00:00Z", sets: sets(5, 1, false) },
    ]);
    expect(days).toEqual([
      { date: "2026-12-10", heavy: true },
      { date: "2026-12-12", heavy: false },
    ]);
  });
});

describe("serie odhaczone „jak w planie” (rir: null) biorą RIR z planu", () => {
  it("przysiad 4×5 @ RIR 1 + RDL 4×6 @ RIR 2 odhaczone jak w planie = ciężka", () => {
    const days = strengthDaysFromLogs([
      { loggedAt: "2026-12-10T17:00:00Z", sets: sets(4, null), plannedRir: 1 },
      { loggedAt: "2026-12-10T17:30:00Z", sets: sets(4, null), plannedRir: 2 },
    ]);
    expect(days).toEqual([{ date: "2026-12-10", heavy: true }]);
  });

  it("zapisany RIR wygrywa z planem; bez RIR w planie i w serii nie jest ciężka", () => {
    expect(strengthDaysFromLogs([{ loggedAt: "2026-12-10T17:00:00Z", sets: sets(8, 4), plannedRir: 1 }])[0]?.heavy).toBe(false);
    expect(strengthDaysFromLogs([{ loggedAt: "2026-12-10T17:00:00Z", sets: sets(8, null), plannedRir: null }])[0]?.heavy).toBe(false);
  });
});

describe("strengthBeforeKeyRun", () => {
  it("liczy ciężką siłownię dzień przed akcentem", () => {
    expect(strengthBeforeKeyRun([heavy("2026-12-09"), heavy("2026-12-12")], [longRun("2026-12-10"), longRun("2026-12-13")], TODAY)).toBe(2);
  });

  it("ten sam dzień i dzień po akcencie się nie liczą", () => {
    expect(strengthBeforeKeyRun([heavy("2026-12-10"), heavy("2026-12-11")], [longRun("2026-12-10")], TODAY)).toBe(0);
  });

  it("lekka siłownia i spokojny bieg się nie liczą", () => {
    expect(strengthBeforeKeyRun([{ date: "2026-12-09", heavy: false }], [longRun("2026-12-10")], TODAY)).toBe(0);
    expect(strengthBeforeKeyRun([heavy("2026-12-09")], [easyRun("2026-12-10")], TODAY)).toBe(0);
  });

  it("akcent po RPE: ≥ 7 przez ≥ 30 min", () => {
    expect(strengthBeforeKeyRun([heavy("2026-12-09")], [{ date: "2026-12-10", durationMin: 45, distanceKm: 9, rpe: 8 }], TODAY)).toBe(1);
  });

  it("tylko biegi w oknie 7 dni (siłownia dzień przed pierwszym dniem okna się liczy)", () => {
    // okno: 7.12–13.12
    expect(strengthBeforeKeyRun([heavy("2026-12-06")], [longRun("2026-12-07")], TODAY)).toBe(1);
    expect(strengthBeforeKeyRun([heavy("2026-12-05")], [longRun("2026-12-06")], TODAY)).toBe(0);
  });
});

describe("obserwacja tygodnia STRENGTH_BEFORE_KEY_RUN", () => {
  it("dwie kolizje → obserwacja, jedna → brak", () => {
    expect(weekObservations({ loggedDays: 5, strengthBeforeKeyRun: 2 }).map((o) => o.rule)).toEqual(["STRENGTH_BEFORE_KEY_RUN"]);
    expect(weekObservations({ loggedDays: 5, strengthBeforeKeyRun: 2 })[0]?.params).toEqual({ count: 2, days: 7 });
    expect(weekObservations({ loggedDays: 5, strengthBeforeKeyRun: 1 })).toEqual([]);
  });

  it("niżej niż uwagi o bezpieczeństwie i w limicie 3 obserwacji", () => {
    const rules = weekObservations({
      loggedDays: 6,
      acuteChronic: 1.8,
      hardDayPairs: 1,
      trainingStreak: 9,
      strengthBeforeKeyRun: 3,
    }).map((o) => o.rule);
    expect(rules).toEqual(["LOAD_SPIKE", "HARD_DAYS_BACK_TO_BACK", "NO_REST_DAYS"]);
    expect(weekObservations({ loggedDays: 6, runDays: 4, strengthBeforeKeyRun: 2 }).map((o) => o.rule)).toEqual(["STRENGTH_BEFORE_KEY_RUN", "CONSISTENT"]);
  });

  it("trendsObservations: bez dni siłowych (moduł wyłączony) nie ma obserwacji; z nimi jest", () => {
    const runs = ["2026-12-08", "2026-12-11", "2026-12-13"].map((date) => ({ date, distanceKm: 18, durationS: 95 * 60 }));
    const strengthDays = [heavy("2026-12-07"), heavy("2026-12-10")];
    const without = trendsObservations({ days: [], runs, today: TODAY });
    expect(without.some((o) => o.rule === "STRENGTH_BEFORE_KEY_RUN")).toBe(false);
    const withStrength = trendsObservations({ days: [], runs, today: TODAY, strengthDays });
    expect(withStrength.find((o) => o.rule === "STRENGTH_BEFORE_KEY_RUN")?.params).toEqual({ count: 2, days: 7 });
  });
});

describe("strengthReadinessHint (#2115)", () => {
  type Item = { prescription: { optional: boolean }; planned: { rir: number | null }[] };
  const item = (n: number, rir: number | null, optional = false): Item => ({ prescription: { optional }, planned: Array.from({ length: n }, () => ({ rir })) });
  const heavy = (items: Item[]) => isHeavyPlannedSession(items, (i) => i.planned);

  it("ciężka zaplanowana sesja: ≥ 8 serii z planowanym RIR ≤ 2; opcjonalne się nie liczą", () => {
    expect(heavy([item(4, 1), item(4, 2)])).toBe(true);
    expect(heavy([item(4, 1), item(4, 3)])).toBe(false);
    expect(heavy([item(4, 1), item(4, 2, true)])).toBe(false);
    expect(heavy([item(8, null)])).toBe(false);
  });

  it("normalnie → brak; spokojniej + lekka → brak; spokojniej/odpoczynek + ciężka → podpowiedź; brak gotowości → brak", () => {
    expect(strengthReadinessHint("normal", true)).toBeNull();
    expect(strengthReadinessHint("easy", false)).toBeNull();
    expect(strengthReadinessHint("easy", true)).toBe("easier");
    expect(strengthReadinessHint("rest", true)).toBe("easier");
    expect(strengthReadinessHint(null, true)).toBeNull();
    expect(strengthReadinessHint(undefined, true)).toBeNull();
  });
});
