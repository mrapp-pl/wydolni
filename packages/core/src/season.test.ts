import { describe, expect, it } from "vitest";
import { MIN_WEEKS_BETWEEN_A, seasonCardData, seasonLoad, seasonWarnings, type SeasonRace } from "./season";

// 2027-04-04 to niedziela; tydzień startu zaczyna się w poniedziałek 2027-03-29
const race = (id: string, date: string, priority: SeasonRace["priority"]): SeasonRace => ({ id, date, priority });

describe("seasonLoad", () => {
  it("start A: taper 80/60/40% i dwa lżejsze tygodnie po", () => {
    const w = seasonLoad([race("pw", "2027-04-04", "A")]);
    expect(w.map((x) => [x.weekStart, x.factor, x.reason])).toEqual([
      ["2027-03-15", 0.8, "taperA"],
      ["2027-03-22", 0.6, "taperA"],
      ["2027-03-29", 0.4, "raceWeekA"],
      ["2027-04-05", 0.5, "recoveryA"],
      ["2027-04-12", 0.75, "recoveryA"],
    ]);
  });

  it("start B: mini-taper i jeden lżejszy tydzień po; C: tylko tydzień startu", () => {
    expect(seasonLoad([race("b", "2027-04-04", "B")]).map((x) => x.factor)).toEqual([0.9, 0.7, 0.8]);
    expect(seasonLoad([race("c", "2027-04-04", "C")])).toEqual([{ weekStart: "2027-03-29", factor: 0.9, reason: "raceWeekC", raceId: "c" }]);
  });

  it("nakładające się tygodnie: obowiązuje mniejszy mnożnik, bez duplikatów", () => {
    // B tydzień po A: tydzień po A (0,5) jest też tygodniem startu B (0,7) → zostaje 0,5
    const w = seasonLoad([race("a", "2027-04-04", "A"), race("b", "2027-04-11", "B")]);
    const wk = new Map(w.map((x) => [x.weekStart, x]));
    expect(wk.get("2027-04-05")).toMatchObject({ factor: 0.5, raceId: "a" });
    expect(new Set(w.map((x) => x.weekStart)).size).toBe(w.length);
    expect(w.every((x, i) => i === 0 || w[i - 1]!.weekStart < x.weekStart)).toBe(true);
  });

  it("przełom roku i niepoprawna data", () => {
    const w = seasonLoad([race("ny", "2027-01-01", "A"), race("bad", "jutro", "A")]);
    expect(w[0]!.weekStart).toBe("2026-12-14");
    expect(w.some((x) => x.raceId === "bad")).toBe(false);
  });

  it("brak startów = brak korekt", () => {
    expect(seasonLoad([])).toEqual([]);
  });
});

describe("seasonWarnings", () => {
  it("ostrzega o dwóch startach A bliżej niż 8 tygodni", () => {
    expect(seasonWarnings([race("a1", "2027-04-04", "A"), race("a2", "2027-05-23", "A")])).toEqual([{ code: "closeA", raceIds: ["a1", "a2"] }]);
    expect(seasonWarnings([race("a1", "2027-04-04", "A"), race("a2", "2027-05-30", "A")])).toEqual([]);
    expect(MIN_WEEKS_BETWEEN_A).toBe(8);
  });
  it("B i C nie wywołują ostrzeżenia", () => {
    expect(seasonWarnings([race("a", "2027-04-04", "A"), race("b", "2027-04-11", "B"), race("c", "2027-04-18", "C")])).toEqual([]);
  });
});

describe("seasonCardData", () => {
  const two = [race("a1", "2027-04-04", "A"), race("a2", "2027-05-23", "A")];
  it("ukryta przy mniej niż dwóch startach", () => {
    expect(seasonCardData([], "2027-03-01")).toBeNull();
    expect(seasonCardData([race("a", "2027-04-04", "A")], "2027-03-01")).toBeNull();
  });
  it("dwa starty z konfliktem: tygodnie od bieżącego poniedziałku i ostrzeżenie", () => {
    const data = seasonCardData(two, "2027-03-31"); // środa; poniedziałek 2027-03-29
    expect(data?.warnings).toEqual([{ code: "closeA", raceIds: ["a1", "a2"] }]);
    expect(data?.weeks[0]?.weekStart).toBe("2027-03-29");
    expect(data?.weeks.every((w) => w.weekStart >= "2027-03-29")).toBe(true);
  });
  it("pomija tygodnie sprzed bieżącego", () => {
    const data = seasonCardData(two, "2027-04-20");
    expect(data?.weeks.every((w) => w.weekStart >= "2027-04-19")).toBe(true);
  });
  it("ukryta, gdy nie ma już nic do pokazania", () => {
    expect(seasonCardData([race("c1", "2027-04-04", "C"), race("c2", "2027-04-11", "C")], "2027-06-01")).toBeNull();
  });
});
