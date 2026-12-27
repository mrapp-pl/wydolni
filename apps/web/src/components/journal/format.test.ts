import { describe, expect, it } from "vitest";
import { activityTitle, durationText, kmText, longDate, paceText, shortDate, sportLabel, weekLabel } from "./format";

describe("daty dziennika", () => {
  it("shortDate: dzień tygodnia, dzień, miesiąc", () => {
    const s = shortDate("2026-11-02");
    expect(s).toMatch(/^pon/i);
    expect(s).toContain("2");
  });
  it("niepoprawna data wraca bez zmian", () => {
    expect(shortDate("nie-data")).toBe("nie-data");
    expect(longDate("nie-data", "2026-11-02T06:30:00Z")).toBe("nie-data");
    expect(weekLabel("x", "y")).toContain("x");
  });
  it("longDate zawiera rok i godzinę warszawską", () => {
    const s = longDate("2026-11-02", "2026-11-02T06:30:00Z");
    expect(s).toContain("2026");
    expect(s).toContain("07:30");
  });
  it("weekLabel łączy początek i koniec tygodnia", () => {
    const s = weekLabel("2026-10-26", "2026-11-01");
    expect(s).toContain("26");
    expect(s).toContain("1");
  });
});

describe("tytuł aktywności", () => {
  it("własny tytuł ma pierwszeństwo, puste znaki są ignorowane", () => {
    expect(activityTitle({ title: "  Długie  ", sport: "run" })).toBe("Długie");
    expect(activityTitle({ title: "   ", sport: "run" })).toBe(sportLabel("run"));
    expect(activityTitle({ title: null, sport: "run" })).toBe(sportLabel("run"));
  });
});

describe("kmText, durationText, paceText", () => {
  it("null dla braku danych", () => {
    expect(kmText(null)).toBeNull();
    expect(kmText(0)).toBeNull();
    expect(durationText(null)).toBeNull();
    expect(paceText(null, 5000)).toBeNull();
    expect(paceText(1500, null)).toBeNull();
    expect(paceText(1500, 0)).toBeNull();
  });
  it("tempo 5 km w 25:00 to 5:00, a dystans w km", () => {
    expect(paceText(1500, 5000)).toBe("5:00");
    expect(kmText(5000)).toMatch(/^5/);
    expect(durationText(1500)).toBe("25:00");
  });
  it("tempo nigdy nie daje „:60”", () => {
    // 4:59,7 min/km powinno zaokrąglić się do 5:00
    expect(paceText(1498.5, 5000)).not.toMatch(/:60/);
  });
});
