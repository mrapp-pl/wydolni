import { describe, expect, it } from "vitest";
import type { CatalogRace } from "./race-catalog";
import { raceToIcs } from "./race-ics";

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
    expect(ics).toContain("DTEND;TZID=Europe/Warsaw:20270411T130000");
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
