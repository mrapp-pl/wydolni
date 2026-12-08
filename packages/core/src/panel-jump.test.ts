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
  it("returns null for ordinary words", () => {
    expect(parseJumpDate("żywienie", "2026-12-08")).toBeNull();
    expect(parseJumpDate("", "2026-12-08")).toBeNull();
  });
});

describe("matchJumpTargets", () => {
  it("matches Polish words typed without diacritics", () => {
    expect(matchJumpTargets(targets, "zywienie").map((t) => t.href)).toEqual(["/app/zywienie"]);
  });
  it("ranks title hits above description hits", () => {
    expect(matchJumpTargets(targets, "dziennik").map((t) => t.href)).toEqual(["/app/dziennik", "/app/zywienie"]);
  });
  it("needs every word and lists everything for an empty query", () => {
    expect(matchJumpTargets(targets, "treningi woda")).toEqual([]);
    expect(matchJumpTargets(targets, "  ")).toHaveLength(3);
  });
});
