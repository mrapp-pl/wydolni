import { describe, expect, it } from "vitest";
import { warsawInstantIso } from "./activity-model";
import { parseDay } from "./csv-util";
import { parseGarminWellnessExport } from "./garmin-wellness";
import { mapHealthRecords } from "./health-import";
import { buildICalendar } from "./ical";
import { mealTimeline } from "./meal-timeline";

// #2209: edge cases around Europe/Warsaw days and the DST nights (29.03 and 25.10.2026, both at 01:00 UTC).
const NOW = new Date("2026-12-01T00:00:00Z");

describe("parseDay (CSV day column)", () => {
  it("a zoned timestamp belongs to its Warsaw day", () => {
    expect(parseDay("2026-12-31T23:30:00Z")).toBe("2027-01-01");
    expect(parseDay("2026-06-30T22:30:00+00:00")).toBe("2026-07-01");
    expect(parseDay("2026-12-01T23:30:00+01:00")).toBe("2026-12-01");
  });
  it("a plain date or a zoneless local time keeps the written date", () => {
    expect(parseDay("2026-12-31")).toBe("2026-12-31");
    expect(parseDay("2026-12-31 23:30")).toBe("2026-12-31");
    expect(parseDay("31.12.2026")).toBe("2026-12-31");
  });
});

describe("mealTimeline on the DST nights", () => {
  const meal = (eaten_at: string, kcal = 100) => ({ eaten_at, kcal, protein_g: 1, carbs_g: 1, fat_g: 1 });
  it("spring forward: the gap is real elapsed time (3 h, not 4 h)", () => {
    const t = mealTimeline([meal("2026-03-28T23:30:00Z"), meal("2026-03-29T02:30:00Z")]); // 00:30 CET, 04:30 CEST
    expect(t.blocks[1]?.gapBeforeMinutes).toBe(180);
    expect(t.blocks[1]?.longGapBefore).toBe(false);
    expect(t.blocks.map((b) => b.time)).toEqual(["00:30", "04:30"]);
  });
  it("fall back: meals stay in the order they were eaten", () => {
    const t = mealTimeline([meal("2026-10-25T01:10:00Z", 2), meal("2026-10-25T00:50:00Z", 1)], { blockMinutes: 10 }); // 02:10 CET, 02:50 CEST
    expect(t.blocks.map((b) => b.meals[0]!.kcal)).toEqual([1, 2]);
    expect(t.blocks[1]?.gapBeforeMinutes).toBe(20);
  });
});

describe("ICS DTEND across a DST change", () => {
  it("a 24 h event from 24.10 12:00 ends 24 h later (11:00 local after fall back)", () => {
    const ics = buildICalendar([{ uid: "x", summary: "24h", date: "2026-10-24", startTime: "12:00", durationMin: 1440 }], { now: NOW });
    expect(ics).toContain("DTEND;TZID=Europe/Warsaw:20261025T110000");
  });
  it("a 2 h night event on 29.03 from 01:00 ends at 04:00 local", () => {
    const ics = buildICalendar([{ uid: "x", summary: "night", date: "2026-03-29", startTime: "01:00", durationMin: 120 }], { now: NOW });
    expect(ics).toContain("DTEND;TZID=Europe/Warsaw:20260329T040000");
  });
  it("an ordinary day is unchanged", () => {
    const ics = buildICalendar([{ uid: "x", summary: "run", date: "2026-12-01", startTime: "18:00", durationMin: 60 }], { now: NOW });
    expect(ics).toContain("DTSTART;TZID=Europe/Warsaw:20261201T180000");
    expect(ics).toContain("DTEND;TZID=Europe/Warsaw:20261201T190000");
  });
});

describe("health import: zoneless timestamps are Warsaw local on every device", () => {
  it("warsawInstantIso reads zoneless values as Warsaw time and zoned values as given", () => {
    expect(warsawInstantIso("2026-12-01T23:30:00")).toBe("2026-12-01T22:30:00.000Z");
    expect(warsawInstantIso("2026-07-01 08:00")).toBe("2026-07-01T06:00:00.000Z");
    expect(warsawInstantIso("2026-12-01T23:30:00Z")).toBe("2026-12-01T23:30:00.000Z");
    expect(warsawInstantIso("2026-12-01T23:30:00+01")).toBe("2026-12-01T22:30:00.000Z");
    expect(warsawInstantIso("nonsense")).toBeNull();
  });
  it("a zoneless weight at 23:30 stays on that day", () => {
    const rec = [{ kind: "weight", source: "health_connect", id: "w1", at: "2026-12-01T23:30:00", value: 70, unit: "kg" }];
    expect(mapHealthRecords(rec as never).wellness.map((w) => w.day)).toEqual(["2026-12-01"]);
  });
});

describe("Garmin wellness: hour-only offsets", () => {
  it("'+01' is read as +01:00 and the night is kept", () => {
    const r = parseGarminWellnessExport({ sleep: [{ sleepStartTimestampGMT: "2026-12-01T22:00:00+01", sleepEndTimestampGMT: "2026-12-02T06:00:00+01" }] });
    expect(r.records.length).toBe(1);
  });
});
