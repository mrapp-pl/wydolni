import { describe, expect, it } from "vitest";
import type { CatalogRace } from "./race-catalog";
import { buildICalendar } from "./ical";
import { defaultRaceDurationMin, raceToIcs, racesToIcs, userRaceToIcsEvent, type UserRaceEventInput } from "./race-ics";

const NOW = new Date("2026-11-30T12:00:00Z");
const race: CatalogRace = {
  id: "polmaraton-przyklad-2027",
  name: "Półmaraton Przykładowy",
  city: "Warszawa",
  date: "2027-04-11",
  distancesKm: [21.0975, 10],
  sourceUrl: "https://example.org/polmaraton",
  checkedAt: "2026-11-20",
};
const unfold = (s: string) => s.replace(/\r\n /g, "");

describe("raceToIcs", () => {
  it("start całodniowy: jedno wydarzenie, stały UID, miejsce i źródło", () => {
    const ics = unfold(raceToIcs(race, NOW)!);
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(1);
    expect(ics).toContain("UID:start-polmaraton-przyklad-2027@wydolni.app");
    expect(ics).toContain("DTSTART;VALUE=DATE:20270411");
    expect(ics).toContain("LOCATION:Warszawa");
    expect(ics).toContain("URL:https://example.org/polmaraton");
    expect(ics).not.toContain("VTIMEZONE");
    expect(ics.endsWith("\r\n")).toBe(true);
  });

  it("z godziną: strefa Europe/Warsaw i VTIMEZONE", () => {
    const ics = unfold(raceToIcs(race, NOW, { startTime: "10:00" })!);
    expect(ics).toContain("DTSTART;TZID=Europe/Warsaw:20270411T100000");
    // longest distance is 21.0975 km → 210 min
    expect(ics).toContain("DTEND;TZID=Europe/Warsaw:20270411T133000");
    expect(ics).toContain("BEGIN:VTIMEZONE");
  });

  it("start w dniu zmiany czasu (28.03.2027) zachowuje czas lokalny", () => {
    const ics = unfold(raceToIcs({ ...race, date: "2027-03-28" }, NOW, { startTime: "09:30" })!);
    expect(ics).toContain("DTSTART;TZID=Europe/Warsaw:20270328T093000");
    expect(ics).toContain("RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU");
  });

  it("zapisy i podwyżka ceny dodają osobne wydarzenia z innymi UID", () => {
    const ics = unfold(raceToIcs(race, NOW, { registrationDeadline: "2027-03-01", priceRiseDate: "2027-01-15" })!);
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(3);
    expect(ics).toContain("UID:start-polmaraton-przyklad-2027-zapisy@wydolni.app");
    expect(ics).toContain("UID:start-polmaraton-przyklad-2027-cena@wydolni.app");
    expect(ics).toContain("DTSTART;VALUE=DATE:20270301");
  });

  it("zapisy ruszają: osobne wydarzenie z godziną w Europe/Warsaw, bez pola — brak wydarzenia", () => {
    const ics = unfold(raceToIcs({ ...race, registrationOpens: { date: "2027-01-01", time: "12:00" } }, NOW)!);
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(2);
    expect(ics).toContain("UID:start-polmaraton-przyklad-2027-zapisy-start@wydolni.app");
    expect(ics).toContain("DTSTART;TZID=Europe/Warsaw:20270101T120000");
    expect(ics).toContain("SUMMARY:Zapisy ruszają: Półmaraton Przykładowy");
    const dateOnly = unfold(raceToIcs({ ...race, registrationOpens: { date: "2027-01-01" } }, NOW)!);
    expect(dateOnly).toContain("DTSTART;VALUE=DATE:20270101");
    expect(unfold(raceToIcs(race, NOW)!).match(/BEGIN:VEVENT/g)).toHaveLength(1);
  });

  it("zapisy otwierane po starcie lub w złej formie są pomijane", () => {
    const late = unfold(raceToIcs({ ...race, registrationOpens: { date: "2027-05-01" } }, NOW)!);
    expect(late.match(/BEGIN:VEVENT/g)).toHaveLength(1);
  });

  it("błędne dane → null", () => {
    expect(raceToIcs({ ...race, date: "2027-02-30" }, NOW)).toBeNull();
    expect(raceToIcs(race, NOW, { startTime: "25:00" })).toBeNull();
    expect(raceToIcs(race, NOW, { registrationDeadline: "2027-04-11" })).toBeNull();
    expect(raceToIcs(race, NOW, { priceRiseDate: "jutro" })).toBeNull();
  });

  it("nazwa ze średnikiem i przecinkiem jest zabezpieczona", () => {
    const ics = unfold(raceToIcs({ ...race, name: "Bieg; Nocny, 10 km" }, NOW)!);
    expect(ics).toContain("SUMMARY:Bieg\\; Nocny\\, 10 km");
  });
});

describe("defaultRaceDurationMin", () => {
  it("is short for short races and long for a marathon", () => {
    expect(defaultRaceDurationMin(5)).toBeLessThanOrEqual(120);
    expect(defaultRaceDurationMin(3)).toBe(90);
    expect(defaultRaceDurationMin(10)).toBe(120);
    expect(defaultRaceDurationMin(21.0975)).toBe(210);
    expect(defaultRaceDurationMin(42.195)).toBeGreaterThanOrEqual(360);
  });
  it("grows with distance", () => {
    const km = [5, 8, 10, 15, 21.0975, 30, 42.195, 50, 100];
    const mins = km.map(defaultRaceDurationMin);
    for (let i = 1; i < mins.length; i++) expect(mins[i]!).toBeGreaterThanOrEqual(mins[i - 1]!);
    expect(mins[mins.length - 1]!).toBeLessThanOrEqual(1440);
  });
  it("falls back to 120 min for invalid distances", () => {
    for (const km of [NaN, 0, -5, Infinity]) expect(defaultRaceDurationMin(km)).toBe(120);
  });
  it("raceToIcs uses the longest distance: 5 km run blocks 90 min, marathon 390 min", () => {
    const ics = (km: number[]) => raceToIcs({ ...race, distancesKm: km }, NOW, { startTime: "10:00" })!.replace(/\r\n /g, "");
    expect(ics([5])).toContain("DTEND;TZID=Europe/Warsaw:20270411T113000");
    expect(ics([42.195, 10])).toContain("DTEND;TZID=Europe/Warsaw:20270411T163000");
  });
  it("race without startTime stays all-day", () => {
    expect(raceToIcs(race, NOW)!).toContain("DTSTART;VALUE=DATE:20270411");
  });
});

describe("racesToIcs", () => {
  const OPTS = { today: "2026-12-02", name: "Starty", baseUrl: "https://www.wydolni.pl/" };
  const past: CatalogRace = { ...race, id: "stary-start", date: "2026-11-01" };
  const sooner: CatalogRace = { ...race, id: "wczesniejszy", name: "Wcześniejszy", date: "2027-01-10" };

  it("includes only races from today on, ordered by date, one event each with stable UIDs", () => {
    const ics = unfold(racesToIcs([race, past, sooner], NOW, OPTS));
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(2);
    expect(ics).not.toContain("stary-start");
    expect(ics.indexOf("UID:start-wczesniejszy@")).toBeLessThan(ics.indexOf("UID:start-polmaraton-przyklad-2027@"));
    expect(ics).toContain("DTSTAMP:20261130T120000Z");
    expect(ics).toContain("Strona startu: https://www.wydolni.pl/starty/wczesniejszy");
  });

  it("a race on today's date is kept; an empty list is still a valid calendar", () => {
    expect(racesToIcs([{ ...race, date: "2026-12-02" }], NOW, OPTS)).toContain("DTSTART;VALUE=DATE:20261202");
    const empty = racesToIcs([], NOW, OPTS);
    expect(empty.startsWith("BEGIN:VCALENDAR\r\n")).toBe(true);
    expect(empty).toContain("X-WR-CALNAME:Starty");
    expect(empty.trimEnd().endsWith("END:VCALENDAR")).toBe(true);
    expect(empty).not.toContain("VEVENT");
  });

  it("skips a registration-open reminder that is already in the past, keeps a future one at Warsaw time across DST", () => {
    const withOpens: CatalogRace = { ...race, registrationOpens: { date: "2027-03-28", time: "10:00" } };
    const ics = unfold(racesToIcs([withOpens], NOW, OPTS));
    expect(ics).toContain("UID:start-polmaraton-przyklad-2027-zapisy-start@");
    expect(ics).toContain("DTSTART;TZID=Europe/Warsaw:20270328T100000");
    expect(ics).toContain("BEGIN:VTIMEZONE");
    const past2: CatalogRace = { ...race, registrationOpens: { date: "2026-11-15" } };
    expect(unfold(racesToIcs([past2], NOW, OPTS)).match(/BEGIN:VEVENT/g)).toHaveLength(1);
  });

  it("single-race output is unchanged by the refactor (no page link line)", () => {
    expect(unfold(raceToIcs(race, NOW)!)).not.toContain("Strona startu:");
  });
});

describe("userRaceToIcsEvent", () => {
  const labels = { goal: (t: string) => `Cel: ${t}`, prediction: (r: string) => `Prognoza: ${r}` };
  const base: UserRaceEventInput = { id: "r1", name: "Półmaraton", date: "2027-04-11", km: 21.0975, location: "Warszawa", notes: null, goalTimeS: 5700, predictedTimeS: null };

  it("bez godziny startu to wydarzenie całodniowe z domyślną długością", () => {
    const e = userRaceToIcsEvent(base, labels);
    expect(e).toMatchObject({ uid: "race-r1", summary: "Półmaraton · 21,1 km", date: "2027-04-11", startTime: null, durationMin: 210, location: "Warszawa", description: "Cel: 1:35:00" });
    const ics = buildICalendar([e], { now: new Date("2026-12-04T10:00:00Z") });
    expect(ics).toContain("DTSTART;VALUE=DATE:20270411");
    expect(ics).toContain("DTEND;VALUE=DATE:20270412");
  });

  it("z godziną i prognozą: wydarzenie z czasem, długość wg wolniejszego końca prognozy", () => {
    const e = userRaceToIcsEvent({ ...base, startTime: "09:00", prediction: { fast: 5400, slow: 5750 }, notes: "Pakiet w sobotę" }, labels);
    expect(e.startTime).toBe("09:00");
    expect(e.durationMin).toBe(96);
    expect(e.description).toBe("Cel: 1:35:00\nPrognoza: 1:30:00–1:35:50\nPakiet w sobotę");
    expect(buildICalendar([e], { now: new Date("2026-12-04T10:00:00Z") })).toContain("DTSTART;TZID=Europe/Warsaw:20270411T090000");
  });

  it("bez celu, prognozy i notatek nie ma opisu; czas z predicted_time_s wyznacza długość", () => {
    const e = userRaceToIcsEvent({ ...base, goalTimeS: null, predictedTimeS: 6000 }, labels);
    expect(e.description).toBeNull();
    expect(e.durationMin).toBe(100);
  });
});
