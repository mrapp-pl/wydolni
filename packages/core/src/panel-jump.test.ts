import { describe, expect, it } from "vitest";
import { matchJumpTargets, parseJumpDate } from "./panel-jump";

const targets = [
  { href: "/app/zywienie", title: "Żywienie", description: "Dziennik posiłków i woda" },
  { href: "/app/zywienie/kalendarz", title: "Kalendarz", description: "Miesiąc z posiłkami i treningami" },
  { href: "/app/dziennik", title: "Dziennik", description: "Treningi i importy" },
];

describe("parseJumpDate", () => {
  it("understands relative words, also without diacritics", () => {
    expect(parseJumpDate("wczoraj", "2026-12-08")).toBe("2026-12-07");
    expect(parseJumpDate(" Dziś ", "2026-12-08")).toBe("2026-12-08");
    expect(parseJumpDate("jutro", "2026-12-31")).toBe("2027-01-01");
    expect(parseJumpDate("przedwczoraj", "2026-03-01")).toBe("2026-02-27");
  });
  it("accepts ISO and Polish numeric dates and rejects impossible ones", () => {
    expect(parseJumpDate("2026-12-05", "2026-12-08")).toBe("2026-12-05");
    expect(parseJumpDate("5.12.2026", "2026-12-08")).toBe("2026-12-05");
    expect(parseJumpDate("2026-02-30", "2026-12-08")).toBeNull();
    expect(parseJumpDate("32.01.2026", "2026-12-08")).toBeNull();
  });
  it("reads a day without a year as the nearest one, also across New Year", () => {
    expect(parseJumpDate("24.12", "2026-12-23")).toBe("2026-12-24");
    expect(parseJumpDate("1.1", "2026-12-23")).toBe("2027-01-01");
    expect(parseJumpDate("30.12.", "2027-01-02")).toBe("2026-12-30");
    expect(parseJumpDate("29.02", "2027-03-10")).toBe("2028-02-29");
    expect(parseJumpDate("31.11", "2026-12-23")).toBeNull();
  });
  it("reads month names, with and without a year", () => {
    expect(parseJumpDate("1 stycznia", "2026-12-23")).toBe("2027-01-01");
    expect(parseJumpDate("5 września 2026", "2026-12-23")).toBe("2026-09-05");
    expect(parseJumpDate("30 lutego", "2026-12-23")).toBeNull();
    expect(parseJumpDate("10 km", "2026-12-23")).toBeNull();
  });
  it("returns null for ordinary words", () => {
    expect(parseJumpDate("żywienie", "2026-12-08")).toBeNull();
    expect(parseJumpDate("", "2026-12-08")).toBeNull();
  });
});

describe("matchJumpTargets", () => {
  it("matches Polish words typed without diacritics", () => {
    expect(matchJumpTargets(targets, "zywienie").map((t) => t.href)).toEqual(["/app/zywienie"]);
  });
  it("finds a screen by another common word", () => {
    const food = { href: "/app/zywienie", title: "Jedzenie", description: "Posiłki i woda", keywords: "żywienie dieta kalorie" };
    expect(matchJumpTargets([food], "zywienie")).toEqual([food]);
  });
  it("ranks title hits above description hits", () => {
    expect(matchJumpTargets(targets, "dziennik").map((t) => t.href)).toEqual(["/app/dziennik", "/app/zywienie"]);
  });
  it("needs every word and lists everything for an empty query", () => {
    expect(matchJumpTargets(targets, "treningi woda")).toEqual([]);
    expect(matchJumpTargets(targets, "  ")).toHaveLength(3);
  });
});
