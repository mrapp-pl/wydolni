import { describe, expect, it } from "vitest";
import { getUnit } from "./catalog";
import { adaptAfterBreak, adaptForAvailableSessions, breakReturnCard, adaptAfterMissed, adaptForFeeling, EASE_UNIT, isLongDay, isQualityDay, MAX_PAUSE_DAYS, minimumSession, MINIMUM_SESSION_S, pausePlan, skippedDaysBefore, type AdaptDay } from "./plan-adapt";

let n = 0;
const day = (date: string, unit: string | null, distanceKm: number, extra: Partial<AdaptDay> = {}): AdaptDay => ({
  id: `d${++n}`,
  date,
  unit,
  distanceKm,
  durationS: 0,
  kind: "run",
  status: "planned",
  ...extra,
});

describe("jednostki", () => {
  it("akcent i długi bieg rozpoznawane z katalogu", () => {
    expect(getUnit(EASE_UNIT)?.category).toBe("E");
    expect(isQualityDay({ unit: "V2", kind: "run" })).toBe(true);
    expect(isLongDay({ unit: "D2", kind: "run" })).toBe(true);
    expect(isQualityDay({ unit: "E1", kind: "run" })).toBe(false);
  });
});

describe("adaptForFeeling", () => {
  // pon 16.11 … niedz 22.11
  const plan = [
    day("2026-11-16", "E1", 8),
    day("2026-11-17", "V2", 10),
    day("2026-11-18", "E1", 8),
    day("2026-11-19", null, 0, { durationS: 1920 }),
    day("2026-11-20", "P3", 12),
    day("2026-11-22", "D2", 20),
    day("2026-11-23", "E1", 6, { status: "done" }),
    day("2026-11-24", null, 10, { kind: "race" }),
  ];

  it("zmęczenie: akcent → trucht ~70%, długi ~75%, spokojne bez zmian, tylko w oknie", () => {
    const changes = adaptForFeeling(plan, { reason: "tired", today: "2026-11-17", days: 3 });
    expect(changes).toEqual([{ id: plan[1]!.id, date: "2026-11-17", action: "ease", unit: "E4", distanceKm: 7, durationS: 0, reason: "tiredQuality" }]);
    const week = adaptForFeeling(plan, { reason: "tired", today: "2026-11-16", days: 7 });
    expect(week.map((c) => [c.date, c.action])).toEqual([
      ["2026-11-17", "ease"],
      ["2026-11-20", "ease"],
      ["2026-11-22", "shorten"],
    ]);
    expect(week.at(-1)).toMatchObject({ distanceKm: 15, reason: "tiredLong" });
  });

  it("choroba: okno odpoczynku, potem 3 dni łagodnego powrotu; start zostaje", () => {
    const changes = adaptForFeeling(plan, { reason: "ill", today: "2026-11-16", days: 3 });
    expect(changes.map((c) => [c.date, c.action, c.reason])).toEqual([
      ["2026-11-16", "skip", "illRest"],
      ["2026-11-17", "skip", "illRest"],
      ["2026-11-18", "skip", "illRest"],
      ["2026-11-19", "ease", "illReturn"],
      ["2026-11-20", "ease", "illReturn"],
    ]);
    // marszobieg bez dystansu: czas ×0,6 do 5 min (32 min → 20 min)
    expect(changes[3]).toMatchObject({ distanceKm: 0, durationS: 1200 });
    expect(changes[4]).toMatchObject({ distanceKm: 7, unit: "E4" });
    const withRace = adaptForFeeling(plan, { reason: "ill", today: "2026-11-22", days: 3 });
    expect(withRace.find((c) => c.date === "2026-11-24")).toMatchObject({ action: "keep", reason: "raceKept" });
    expect(withRace.some((c) => c.date === "2026-11-23")).toBe(false);
  });

  it("ból: wszystko w oknie pominięte, bez automatycznego powrotu; okno 1–14 dni", () => {
    const changes = adaptForFeeling(plan, { reason: "pain", today: "2026-11-16", days: 2 });
    expect(changes.map((c) => c.reason)).toEqual(["painRest", "painRest"]);
    expect(adaptForFeeling(plan, { reason: "pain", today: "2026-11-16", days: 0 })).toHaveLength(1);
  });
});

describe("adaptAfterMissed", () => {
  it("opuszczony akcent przenosi na wolny dzień bez ciężkich sąsiadów; spokojny pomija", () => {
    const plan = [
      day("2026-11-16", "E1", 8),
      day("2026-11-17", "V2", 10),
      day("2026-11-19", "E1", 8),
      day("2026-11-21", "D2", 18),
    ];
    const changes = adaptAfterMissed(plan, { today: "2026-11-18", doneDates: [] });
    expect(changes).toEqual([
      { id: plan[0]!.id, date: "2026-11-16", action: "skip", reason: "missedEasy" },
      { id: plan[1]!.id, date: "2026-11-17", action: "move", toDate: "2026-11-18", reason: "missedMove" },
    ]);
  });

  it("zrobione w dzienniku się nie liczy; brak bezpiecznego dnia → nie nadrabiamy", () => {
    const plan = [day("2026-11-17", "V2", 10), day("2026-11-18", "P3", 12), day("2026-11-19", "E1", 8), day("2026-11-20", "D2", 18)];
    expect(adaptAfterMissed(plan, { today: "2026-11-19", doneDates: ["2026-11-18"] })).toEqual([
      { id: plan[0]!.id, date: "2026-11-17", action: "skip", reason: "missedDrop" },
    ]);
  });

  it("nie przenosi na następny tydzień i nie patrzy na poprzedni", () => {
    const plan = [day("2026-11-13", "V2", 10), day("2026-11-21", "V2", 10), day("2026-11-22", "E1", 6)];
    expect(adaptAfterMissed(plan, { today: "2026-11-22", doneDates: [] })).toEqual([
      { id: plan[1]!.id, date: "2026-11-21", action: "skip", reason: "missedDrop" },
    ]);
    // wolna niedziela (dziś) — przeniesienie w tym samym tygodniu jest w porządku
    expect(adaptAfterMissed(plan.slice(0, 2), { today: "2026-11-22", doneDates: [] })[0]).toMatchObject({ action: "move", toDate: "2026-11-22" });
  });
});

describe("adaptAfterBreak", () => {
  const plan = [
    day("2026-11-17", "E1", 8),
    day("2026-11-18", "V2", 10),
    day("2026-11-20", "E1", 8),
    day("2026-11-22", "D2", 20),
    day("2026-11-25", "P3", 12),
    day("2026-11-30", null, 10, { kind: "race" }),
  ];
  const run = (skippedDays: number, today = "2026-11-17") => adaptAfterBreak(plan, { today, skippedDays });

  it("0–2 dni: bez zmian", () => {
    for (const n of [0, 1, 2, -5, Number.NaN]) expect(run(n)).toMatchObject({ tier: "none", changes: [], summary: "" });
  });

  it("3 dni: okno 4 dni, skraca ~15%, akcent zostaje", () => {
    const r = run(3);
    expect(r.tier).toBe("short");
    expect(r.changes.map((c) => [c.date, c.action])).toEqual([
      ["2026-11-17", "shorten"],
      ["2026-11-18", "shorten"],
      ["2026-11-20", "shorten"],
    ]);
    expect(r.changes[0]).toMatchObject({ distanceKm: 7, reason: "breakReturn" });
  });

  it("7 dni: akcent w pierwszych 3 dniach → trucht, długi bieg skrócony", () => {
    const r = run(7);
    expect(r.tier).toBe("week");
    expect(r.changes.find((c) => c.date === "2026-11-18")).toMatchObject({ action: "ease", unit: "E4" });
    expect(r.changes.find((c) => c.date === "2026-11-22")).toMatchObject({ action: "shorten", distanceKm: 15 });
  });

  it("14 dni: okno 14 dni, akcent po 7 dniach tylko skrócony", () => {
    const r = run(14);
    expect(r.tier).toBe("fortnight");
    expect(r.changes.find((c) => c.date === "2026-11-18")).toMatchObject({ action: "ease" });
    expect(r.changes.find((c) => c.date === "2026-11-25")).toMatchObject({ action: "shorten" });
    expect(r.changes.find((c) => c.date === "2026-11-30")).toMatchObject({ action: "keep" });
  });

  it("28 dni: najmocniejsze cięcie, start w oknie → keep", () => {
    const r = run(28, "2026-11-20");
    expect(r.tier).toBe("long");
    expect(r.changes.find((c) => c.date === "2026-11-22")).toMatchObject({ action: "shorten", distanceKm: 10 });
    expect(r.changes.find((c) => c.date === "2026-11-30")).toMatchObject({ action: "keep", reason: "raceKept" });
  });

  it("granice okna liczone od dziś; wykonane dni pomijane", () => {
    const p = [day("2026-11-16", "E1", 8, { status: "done" }), day("2026-11-22", "E1", 8)];
    expect(adaptAfterBreak(p, { today: "2026-11-22", skippedDays: 7 }).changes).toHaveLength(1);
    expect(adaptAfterBreak(p, { today: "2026-11-16", skippedDays: 7 }).changes.map((c) => c.date)).toEqual(["2026-11-22"]);
  });

  it("deterministyczne, bez mutacji planu, summary po polsku", () => {
    const copy = JSON.stringify(plan);
    expect(run(7)).toEqual(run(7));
    expect(JSON.stringify(plan)).toBe(copy);
    expect(run(7).summary).toMatch(/^Skróciliśmy .* bo przerwa trwała 7 dni/);
  });
});

describe("skippedDaysBefore", () => {
  it("liczy dni bez biegu przed dziś (wczorajszy bieg = 0)", () => {
    expect(skippedDaysBefore(["2026-11-16"], "2026-11-17")).toBe(0);
    expect(skippedDaysBefore(["2026-11-10"], "2026-11-17")).toBe(6);
    expect(skippedDaysBefore(["2026-10-01", "2026-11-10"], "2026-11-17")).toBe(6);
  });

  it("dzisiejszy bieg i przyszłość się nie liczą", () => {
    expect(skippedDaysBefore(["2026-11-17", "2026-11-20"], "2026-11-17")).toBeNull();
    expect(skippedDaysBefore(["2026-11-14", "2026-11-17"], "2026-11-17")).toBe(2);
  });

  it("brak aktywności = null (nic nie proponujemy)", () => {
    expect(skippedDaysBefore([], "2026-11-17")).toBeNull();
  });

  it("zgrywa się z progami powrotu: 7 dni bez biegu → stopień „week”", () => {
    const skipped = skippedDaysBefore(["2026-11-09"], "2026-11-17")!;
    expect(skipped).toBe(7);
    expect(adaptAfterBreak([], { today: "2026-11-17", skippedDays: skipped }).tier).toBe("week");
  });
});

describe("minimumSession", () => {
  it("akcent i długi bieg → trucht 10 min", () => {
    for (const unit of ["V2", "D2"]) {
      const d = day("2026-12-02", unit, 12);
      expect(minimumSession(d)).toEqual({ id: d.id, date: d.date, action: "minimum", unit: EASE_UNIT, durationS: MINIMUM_SESSION_S, reason: "minimum" });
    }
  });
  it("spokojny bieg i marszobieg zachowują rodzaj dnia (unit null)", () => {
    expect(minimumSession(day("2026-12-02", "E1", 8))).toMatchObject({ action: "minimum", unit: null, durationS: 600 });
    expect(minimumSession(day("2026-12-02", null, 0, { durationS: 35 * 60 }))).toMatchObject({ action: "minimum", unit: null });
  });
  it("start, wykonane, pominięte i już krótkie dni → null", () => {
    expect(minimumSession(day("2026-12-02", null, 42, { kind: "race" }))).toBeNull();
    expect(minimumSession(day("2026-12-02", "E1", 8, { status: "done" }))).toBeNull();
    expect(minimumSession(day("2026-12-02", "E1", 8, { status: "skipped" }))).toBeNull();
    expect(minimumSession(day("2026-12-02", null, 0, { durationS: 600 }))).toBeNull();
    expect(minimumSession(day("2026-12-02", null, 0, { durationS: 480 }))).toBeNull();
  });
});

describe("pausePlan", () => {
  const plan = () => [
    day("2026-12-01", "E1", 6, { status: "done" }),
    day("2026-12-03", "V2", 8),
    day("2026-12-06", "D2", 14),
    day("2026-12-20", "E1", 5),
    day("2026-12-27", null, 21, { kind: "race" }),
  ];

  it("przesuwa niewykonane dni o czas pauzy, wykonane i start zostają", () => {
    const p = pausePlan(plan(), { from: "2026-12-02", days: 7 })!;
    expect(p.resumeDate).toBe("2026-12-09");
    const moves = p.shifts.filter((c) => c.action === "move");
    expect(moves.map((c) => (c.action === "move" ? c.toDate : ""))).toEqual(["2026-12-10", "2026-12-13"]);
    expect(p.shifts.find((c) => c.action === "skip")).toMatchObject({ date: "2026-12-20", reason: "pauseDrop" });
    expect(p.shifts.some((c) => c.date === "2026-12-01" || c.date === "2026-12-27")).toBe(false);
    expect(p.raceAffected).toBe(true);
  });

  it("łagodny powrót liczy się od dnia wznowienia na przesuniętym planie", () => {
    const p = pausePlan(plan(), { from: "2026-12-02", days: 7 })!;
    expect(p.comeback.tier).toBe("week");
    expect(p.comeback.changes.some((c) => c.date === "2026-12-10" && c.action === "ease")).toBe(true);
  });

  it("bez startu nic nie jest pomijane", () => {
    const p = pausePlan(plan().slice(0, 4), { from: "2026-12-02", days: 14 })!;
    expect(p.shifts.every((c) => c.action === "move")).toBe(true);
    expect(p.raceAffected).toBe(false);
    expect(p.comeback.tier).toBe("fortnight");
  });

  it("pauza w trakcie której wypada start oznacza raceAffected", () => {
    const p = pausePlan(plan(), { from: "2026-12-02", days: 30 })!;
    expect(p.raceAffected).toBe(true);
  });

  it("odrzuca nieprawidłową długość", () => {
    expect(pausePlan(plan(), { from: "2026-12-02", days: 0 })).toBeNull();
    expect(pausePlan(plan(), { from: "2026-12-02", days: 1.5 })).toBeNull();
    expect(pausePlan(plan(), { from: "2026-12-02", days: MAX_PAUSE_DAYS + 1 })).toBeNull();
  });
});

describe("adaptForAvailableSessions (Plan B na tydzień)", () => {
  // pon 16.11 … niedz 22.11
  const week = () => [
    day("2026-11-16", "E1", 8),
    day("2026-11-17", "V2", 10),
    day("2026-11-19", "E1", 8),
    day("2026-11-20", "P3", 12),
    day("2026-11-22", "D2", 20),
  ];
  const skipped = (cs: ReturnType<typeof adaptForAvailableSessions>) => cs.filter((c) => c.action === "skip").map((c) => c.date);

  it("tyle treningów, ile zaplanowano lub więcej: bez zmian", () => {
    expect(adaptForAvailableSessions(week(), { today: "2026-11-16", sessions: 5 })).toEqual([]);
    expect(adaptForAvailableSessions(week(), { today: "2026-11-16", sessions: 7 })).toEqual([]);
  });

  it("3 treningi: zostaje długi bieg i dwa akcenty, spokojne biegi pominięte, bez dokładania km", () => {
    const cs = adaptForAvailableSessions(week(), { today: "2026-11-16", sessions: 3 });
    expect(skipped(cs)).toEqual(["2026-11-16", "2026-11-19"]);
    expect(cs.every((c) => c.action === "skip")).toBe(true);
  });

  it("1 trening: zostaje długi bieg", () => {
    const cs = adaptForAvailableSessions(week(), { today: "2026-11-16", sessions: 1 });
    expect(skipped(cs)).toEqual(["2026-11-16", "2026-11-17", "2026-11-19", "2026-11-20"]);
  });

  it("0 treningów: wszystko pominięte, start zostaje nietknięty", () => {
    const plan = [...week(), day("2026-11-21", null, 10, { kind: "race" })];
    const cs = adaptForAvailableSessions(plan, { today: "2026-11-16", sessions: 0 });
    expect(skipped(cs)).toHaveLength(5);
    expect(cs.some((c) => c.date === "2026-11-21")).toBe(false);
  });

  it("zrobione w tym tygodniu zaliczają się do limitu; dni przed dziś nie są nadrabiane", () => {
    const plan = week();
    plan[0] = { ...plan[0]!, status: "done" };
    plan[1] = { ...plan[1]!, status: "done" };
    const cs = adaptForAvailableSessions(plan, { today: "2026-11-19", sessions: 3 });
    expect(skipped(cs)).toEqual(["2026-11-19", "2026-11-20"]);
    expect(adaptForAvailableSessions(plan, { today: "2026-11-19", sessions: 2 })).toHaveLength(3);
  });

  it("akcent tuż po wykonanym ciężkim dniu → trucht, nie dwa mocne z rzędu", () => {
    const plan = [day("2026-11-17", "V2", 10, { status: "done" }), day("2026-11-18", "V2", 10), day("2026-11-21", "E1", 8)];
    const cs = adaptForAvailableSessions(plan, { today: "2026-11-18", sessions: 2 });
    expect(cs).toHaveLength(2);
    expect(cs[0]).toMatchObject({ action: "ease", unit: EASE_UNIT, reason: "availableEase" });
    expect(cs[1]).toMatchObject({ action: "skip", date: "2026-11-21", reason: "availableDrop" });
  });

  it("wartości spoza zakresu są ograniczane, wynik deterministyczny", () => {
    expect(adaptForAvailableSessions(week(), { today: "2026-11-16", sessions: -3 })).toHaveLength(5);
    expect(adaptForAvailableSessions(week(), { today: "2026-11-16", sessions: Number.NaN })).toHaveLength(5);
    const plan = week();
    const a = adaptForAvailableSessions(plan, { today: "2026-11-16", sessions: 2 });
    expect(adaptForAvailableSessions(plan, { today: "2026-11-16", sessions: 2 })).toEqual(a);
  });
});

describe("breakReturnCard", () => {
  const plan = [day("2026-12-08", "E2", 10), day("2026-12-09", "T1", 8)];
  it("ukryta bez żadnej aktywności w danych", () => {
    expect(breakReturnCard(plan, [], "2026-12-08")).toBeNull();
  });
  it("ukryta przy krótkiej przerwie (0–2 dni)", () => {
    expect(breakReturnCard(plan, ["2026-12-06"], "2026-12-08")).toBeNull();
  });
  it("ukryta, gdy w planie nie ma nic do zmiany", () => {
    expect(breakReturnCard([], ["2026-11-20"], "2026-12-08")).toBeNull();
  });
  it("po tygodniowej przerwie pokazuje propozycję ze zmianami", () => {
    const p = breakReturnCard(plan, ["2026-11-30"], "2026-12-08");
    expect(p).not.toBeNull();
    expect(p?.skippedDays).toBe(7);
    expect(p?.changes.some((c) => c.action !== "keep")).toBe(true);
  });
  it("dzisiejsza aktywność się nie liczy (dzień trwa)", () => {
    expect(breakReturnCard(plan, ["2026-12-08"], "2026-12-08")).toBeNull();
  });
});
