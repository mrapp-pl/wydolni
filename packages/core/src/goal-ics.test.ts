import { describe, expect, it } from "vitest";
import { type GoalIcsInput, goalDistanceParam, goalPlanHref, goalToIcs, parseBaseKm, parseGoalDistanceParam, trainingSlotMinutes } from "./goal-ics";

const NOW = new Date("2026-01-02T10:00:00Z");
const base: GoalIcsInput = { distanceKm: 21.0975, raceDate: "2026-04-26", today: "2026-01-02", level: "B", baseWeeklyKm: 30, daysPerWeek: 5, raceName: "Półmaraton" };

describe("goalToIcs", () => {
  it("półmaraton: plik z wydarzeniami całodniowymi, CRLF, start na końcu", () => {
    const r = goalToIcs(base, NOW);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.kind).toBe("hm");
    expect(r.ics.startsWith("BEGIN:VCALENDAR\r\n")).toBe(true);
    expect(r.ics.trimEnd().endsWith("END:VCALENDAR")).toBe(true);
    expect((r.ics.match(/BEGIN:VEVENT/g) ?? []).length).toBe(r.eventCount);
    expect(r.ics).toContain("DTSTART;VALUE=DATE:20260426");
    expect(r.ics).not.toContain("VTIMEZONE");
    expect(r.block.violations).toEqual([]);
  });

  it("UID są stałe i niepowtarzalne (ponowny import nie dubluje)", () => {
    const a = goalToIcs(base, NOW);
    const b = goalToIcs(base, new Date("2026-01-03T00:00:00Z"));
    if (!a.ok || !b.ok) throw new Error("oczekiwano ok");
    const uids = (s: string) => [...s.matchAll(/UID:(.+)\r\n/g)].map((m) => m[1]);
    expect(uids(a.ics)).toEqual(uids(b.ics));
    expect(new Set(uids(a.ics)).size).toBe(uids(a.ics).length);
  });

  it("plan przez zmianę czasu (marzec): daty dalej poprawne, bez przesunięć", () => {
    const r = goalToIcs({ ...base, today: "2026-02-20", raceDate: "2026-04-12" }, NOW);
    if (!r.ok) throw new Error("oczekiwano ok");
    const dates = r.block.days.map((d) => d.date);
    expect(dates).toEqual([...dates].sort());
    expect(r.ics).toContain("DTSTART;VALUE=DATE:20260329");
  });

  it("odrzuca: data przeszła, zbyt blisko, zbyt daleko, zły format", () => {
    expect(goalToIcs({ ...base, raceDate: "2026-01-02" }, NOW)).toEqual({ ok: false, issue: "past" });
    expect(goalToIcs({ ...base, raceDate: "2026-01-20" }, NOW)).toEqual({ ok: false, issue: "too_soon" });
    expect(goalToIcs({ ...base, raceDate: "2027-01-02" }, NOW)).toEqual({ ok: false, issue: "too_far" });
    expect(goalToIcs({ ...base, raceDate: "26-04-2026" }, NOW)).toEqual({ ok: false, issue: "bad_date" });
  });

  it("odrzuca ultra, poziom C i absurdalne km", () => {
    expect(goalToIcs({ ...base, distanceKm: 50 }, NOW)).toEqual({ ok: false, issue: "distance" });
    expect(goalToIcs({ ...base, level: "C" }, NOW)).toEqual({ ok: false, issue: "level" });
    expect(goalToIcs({ ...base, baseWeeklyKm: 500 }, NOW)).toEqual({ ok: false, issue: "base_km" });
    expect(goalToIcs({ ...base, distanceKm: Number.NaN }, NOW)).toEqual({ ok: false, issue: "distance" });
  });

  it("5 km i 10 km działają", () => {
    for (const km of [5, 10]) {
      const r = goalToIcs({ ...base, distanceKm: km, daysPerWeek: 4 }, NOW);
      expect(r.ok).toBe(true);
    }
  });

  it("nazwa z przecinkiem i średnikiem jest zabezpieczona w pliku", () => {
    const r = goalToIcs({ ...base, raceName: "Półmaraton, Warszawa; 2026" }, NOW);
    if (!r.ok) throw new Error("oczekiwano ok");
    expect(r.ics).toContain("Półmaraton\\, Warszawa\\; 2026");
  });
});

describe("parseBaseKm", () => {
  it("rozróżnia puste, nieprawidłowe, zero i kilometry", () => {
    expect(parseBaseKm("")).toEqual({ kind: "empty" });
    expect(parseBaseKm("  ")).toEqual({ kind: "empty" });
    expect(parseBaseKm("abc")).toEqual({ kind: "invalid" });
    expect(parseBaseKm("-5")).toEqual({ kind: "invalid" });
    expect(parseBaseKm("0")).toEqual({ kind: "beginner" });
    expect(parseBaseKm("0,0")).toEqual({ kind: "beginner" });
    expect(parseBaseKm("20")).toEqual({ kind: "km", km: 20 });
    expect(parseBaseKm("12,5")).toEqual({ kind: "km", km: 12.5 });
  });
});

describe("goalPlanHref / parseGoalDistanceParam (#840)", () => {
  it("buduje adres dla dystansów obsługiwanych przez kreator", () => {
    expect(goalPlanHref("5k")).toBe("/plan-na-cel?dystans=5");
    expect(goalPlanHref("10k")).toBe("/plan-na-cel?dystans=10");
    expect(goalPlanHref("hm")).toBe("/plan-na-cel?dystans=hm");
    expect(goalPlanHref("marathon")).toBe("/plan-na-cel?dystans=maraton");
  });
  it("odczytuje parametr w obie strony i odrzuca nieznane wartości", () => {
    expect(parseGoalDistanceParam("5")).toBe("5");
    expect(parseGoalDistanceParam("10")).toBe("10");
    expect(parseGoalDistanceParam("hm")).toBe("21.0975");
    expect(parseGoalDistanceParam("maraton")).toBe("42.195");
    for (const bad of ["marathon", "42", "", null, undefined, "__proto__", "constructor"]) {
      expect(parseGoalDistanceParam(bad)).toBeNull();
    }
  });
});

describe("goalDistanceParam", () => {
  it("5 km, 10 km i półmaraton (±1%) dają wartość pola, reszta null", () => {
    expect(goalDistanceParam(5)).toBe("5");
    expect(goalDistanceParam(10.05)).toBe("10");
    expect(goalDistanceParam(21.0975)).toBe("21.0975");
    expect(goalDistanceParam(21.1)).toBe("21.0975");
    expect(goalDistanceParam(42.195)).toBeNull();
    expect(goalDistanceParam(8)).toBeNull();
    expect(goalDistanceParam(Number.NaN)).toBeNull();
  });
});

describe("goalToIcs — maraton (#852)", () => {
  const m: GoalIcsInput = { ...base, distanceKm: 42.195, raceDate: "2026-05-03", raceName: "Maraton" };
  it("16 tygodni przed startem: plik .ics z maratonem", () => {
    const r = goalToIcs(m, NOW);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.kind).toBe("marathon");
  });
  it("mniej niż 12 tygodni: too_soon (dla półmaratonu ten sam termin jest dozwolony)", () => {
    const soon = { ...m, raceDate: "2026-03-20" };
    expect(goalToIcs(soon, NOW)).toEqual({ ok: false, issue: "too_soon" });
    expect(goalToIcs({ ...soon, distanceKm: 21.0975 }, NOW).ok).toBe(true);
  });
});

describe("goalToIcs — godzina treningów (#1259)", () => {
  it("bez godziny wszystkie wpisy są całodniowe (jak dotąd)", () => {
    const r = goalToIcs(base, NOW);
    if (!r.ok) throw new Error("expected ok");
    expect(r.ics).not.toContain("DTSTART;TZID");
    expect(r.ics).not.toContain("BEGIN:VTIMEZONE");
  });

  it("z godziną treningi mają DTSTART/DTEND w Europe/Warsaw, a start zostaje całodniowy", () => {
    const r = goalToIcs({ ...base, trainingTime: "18:30" }, NOW);
    if (!r.ok) throw new Error("expected ok");
    expect(r.ics).toContain("BEGIN:VTIMEZONE");
    const events = r.ics.split("BEGIN:VEVENT").slice(1);
    expect(events).toHaveLength(r.eventCount);
    const race = events.find((e) => e.includes("DTSTART;VALUE=DATE:20260426"));
    expect(race).toBeDefined();
    const timed = events.filter((e) => e.includes("DTSTART;TZID=Europe/Warsaw:") && e.includes("T183000"));
    expect(timed).toHaveLength(r.eventCount - 1);
    expect(timed[0]).toContain("orientacyjna");
  });

  it("zła godzina → issue time; spacje i pusty tekst = brak godziny", () => {
    expect(goalToIcs({ ...base, trainingTime: "25:00" }, NOW)).toEqual({ ok: false, issue: "time" });
    expect(goalToIcs({ ...base, trainingTime: "abc" }, NOW)).toEqual({ ok: false, issue: "time" });
    const r = goalToIcs({ ...base, trainingTime: "  " }, NOW);
    expect(r.ok && !r.ics.includes("DTSTART;TZID")).toBe(true);
  });

  it("długość wpisu rośnie z dystansem, ale mieści się w 30–240 min", () => {
    expect(trainingSlotMinutes(3)).toBe(35);
    expect(trainingSlotMinutes(10)).toBe(80);
    expect(trainingSlotMinutes(40)).toBe(240);
    expect(trainingSlotMinutes(1)).toBe(30);
  });
});
