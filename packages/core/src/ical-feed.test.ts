import { describe, expect, it } from "vitest";
import { type ICalEvent, buildFeed, buildICalendar } from "./ical";

const unfold = (ics: string) => ics.replace(/\r\n /g, "").split("\r\n");
const ev = (over: Partial<ICalEvent> = {}): ICalEvent => ({
  uid: "plan-1", summary: "Easy run", date: "2026-12-10", sequence: 2, updatedAt: "2026-12-05T08:00:00Z", ...over,
});

describe("buildFeed", () => {
  it("jest stabilny: to samo wejście (też w innej kolejności) daje identyczny plik", () => {
    const a = ev(), b = ev({ uid: "race-9", date: "2026-12-01", startTime: "09:00" });
    expect(buildFeed([a, b], { name: "Wydolni" })).toBe(buildFeed([b, a], { name: "Wydolni" }));
  });

  it("UID stały, SEQUENCE i DTSTAMP z rekordu; zmiana rekordu zmienia SEQUENCE, UID zostaje", () => {
    const l1 = unfold(buildFeed([ev()], { name: "W" }));
    const l2 = unfold(buildFeed([ev({ sequence: 3, updatedAt: "2026-12-06T09:30:00Z", summary: "Tempo" })], { name: "W" }));
    expect(l1).toContain("UID:plan-1@wydolni.app");
    expect(l1).toContain("SEQUENCE:2");
    expect(l1).toContain("DTSTAMP:20261205T080000Z");
    expect(l1).toContain("LAST-MODIFIED:20261205T080000Z");
    expect(l2).toContain("UID:plan-1@wydolni.app");
    expect(l2).toContain("SEQUENCE:3");
    expect(l2).toContain("DTSTAMP:20261206T093000Z");
  });

  it("brak updatedAt/sequence: stały DTSTAMP z epoki i SEQUENCE:0 (bez zegara)", () => {
    const lines = unfold(buildFeed([ev({ sequence: undefined, updatedAt: undefined })], { name: "W" }));
    expect(lines).toContain("SEQUENCE:0");
    expect(lines).toContain("DTSTAMP:19700101T000000Z");
  });

  it("nagłówek kanału: nazwa, odświeżanie; całodniowe bez VTIMEZONE, z godziną z VTIMEZONE (dzień zmiany czasu)", () => {
    const allDay = unfold(buildFeed([ev()], { name: "Plan, starty" }));
    expect(allDay).toContain("X-WR-CALNAME:Plan\\, starty");
    expect(allDay).toContain("REFRESH-INTERVAL;VALUE=DURATION:PT6H");
    expect(allDay).toContain("DTSTART;VALUE=DATE:20261210");
    expect(allDay).toContain("DTEND;VALUE=DATE:20261211");
    expect(allDay).not.toContain("BEGIN:VTIMEZONE");
    const timed = unfold(buildFeed([ev({ date: "2027-03-28", startTime: "09:00", durationMin: 95 })], { name: "W" }));
    expect(timed).toContain("BEGIN:VTIMEZONE");
    expect(timed).toContain("DTSTART;TZID=Europe/Warsaw:20270328T090000");
    expect(timed).toContain("DTEND;TZID=Europe/Warsaw:20270328T103500");
  });

  it("zawijanie po 75 oktetach i escapowanie także w kanale", () => {
    const ics = buildFeed([ev({ summary: "Ż".repeat(80), description: "a;b,c\nd" })], { name: "W" });
    for (const raw of ics.split("\r\n")) expect(new TextEncoder().encode(raw).length).toBeLessThanOrEqual(75);
    expect(unfold(ics)).toContain("DESCRIPTION:a\\;b\\,c\\nd");
    expect(ics.endsWith("\r\n")).toBe(true);
  });

  it("buildICalendar bez zmian: brak SEQUENCE, DTSTAMP z `now`", () => {
    const lines = unfold(buildICalendar([ev()], { now: new Date("2026-11-02T10:15:30.123Z") }));
    expect(lines).toContain("DTSTAMP:20261102T101530Z");
    expect(lines.some((l) => l.startsWith("SEQUENCE") || l.startsWith("REFRESH"))).toBe(false);
  });
});
