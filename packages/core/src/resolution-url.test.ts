import { describe, expect, it } from "vitest";
import { defaultResolutionState, parseResolutionState, serializeResolutionState } from "./resolution-url";

const TODAY = "2026-12-01";
const p = (q: string) => new URLSearchParams(q);

describe("resolution-url", () => {
  it("domyślny stan: termin w poniedziałek ok. 5 miesięcy dalej (21 tygodni od najbliższego poniedziałku)", () => {
    expect(defaultResolutionState(TODAY)).toEqual({ weeklyKm: 10, goal: "10k", deadline: "2027-05-03" });
  });

  it("pusty adres daje domyślny stan", () => {
    expect(parseResolutionState(p(""), TODAY)).toEqual(defaultResolutionState(TODAY));
  });

  it("odczyt i zapis są odwrotne", () => {
    const state = { weeklyKm: 12.5, goal: "hm" as const, deadline: "2027-05-09" };
    expect(parseResolutionState(p(serializeResolutionState(state)), TODAY)).toEqual(state);
  });

  it("złe wartości zastępuje domyślnymi (każda osobno)", () => {
    const d = defaultResolutionState(TODAY);
    expect(parseResolutionState(p("km=abc&cel=ultra&do=2027-02-30"), TODAY)).toEqual(d);
    expect(parseResolutionState(p("km=999"), TODAY).weeklyKm).toBe(d.weeklyKm);
    expect(parseResolutionState(p("km=-5"), TODAY).weeklyKm).toBe(d.weeklyKm);
    expect(parseResolutionState(p("cel=5k"), TODAY)).toMatchObject({ goal: "5k", weeklyKm: d.weeklyKm });
  });

  it("termin z przeszłości albo dalszy niż 2 lata to termin domyślny", () => {
    const d = defaultResolutionState(TODAY).deadline;
    expect(parseResolutionState(p("do=2026-11-01"), TODAY).deadline).toBe(d);
    expect(parseResolutionState(p("do=2026-12-01"), TODAY).deadline).toBe(d);
    expect(parseResolutionState(p("do=2031-01-01"), TODAY).deadline).toBe(d);
  });

  it("0 km (dopiero zaczynam) jest poprawne", () => {
    expect(parseResolutionState(p("km=0"), TODAY).weeklyKm).toBe(0);
  });
});
