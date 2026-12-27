import { describe, expect, it } from "vitest";
import { buildICalendar } from "./ical";

const ends = (date: string, startTime: string, durationMin: number) =>
  buildICalendar([{ uid: "x", summary: "s", date, startTime, durationMin }], { now: new Date("2026-01-01T00:00:00Z") })
    .split("\r\n")
    .find((l) => l.startsWith("DTEND"));

describe("ICS DTEND across Warsaw DST changes", () => {
  it("24 h event on 24 Oct ends at 11:00 next day (24 real hours)", () => {
    expect(ends("2026-10-24", "12:00", 1440)).toBe("DTEND;TZID=Europe/Warsaw:20261025T110000");
  });
  it("2 h event at 01:00 on the 28 Mar 2027 change day ends at 04:00 wall clock", () => {
    expect(ends("2027-03-28", "01:00", 120)).toBe("DTEND;TZID=Europe/Warsaw:20270328T040000");
  });
  it("start in the missing hour (02:30 on 29 Mar 2026) never ends before it starts", () => {
    const end = ends("2026-03-29", "02:30", 45)!;
    expect(end).toBe("DTEND;TZID=Europe/Warsaw:20260329T041500");
  });
  it("normal days are unchanged", () => {
    expect(ends("2026-12-08", "17:00", 92)).toBe("DTEND;TZID=Europe/Warsaw:20261208T183200");
    expect(ends("2026-07-08", "23:30", 60)).toBe("DTEND;TZID=Europe/Warsaw:20260709T003000");
  });
});
