import { describe, expect, it } from "vitest";
import { t } from "@wydolni/ui-tokens/i18n";
import { dayAriaLabel, dayHref } from "./WeekView";

const day = (over = {}) => ({ date: "2026-12-02", plannedKm: 0, doneKm: 0, isToday: false, missed: false, mealsLogged: false, trained: false, sessions: [], strength: [], free: false, ...over });

describe("WeekView day rows", () => {
  it("reads the full sentence with plan and result", () => {
    expect(dayAriaLabel(day({ plannedKm: 8, doneKm: 8.4 }))).toBe("śr. 2 grudnia, plan 8 km, zrobione 8,4 km, środa");
  });

  it("covers planned only, missed, done only and rest", () => {
    expect(dayAriaLabel(day({ plannedKm: 6 }))).toBe("śr. 2 grudnia, plan 6 km, środa");
    expect(dayAriaLabel(day({ plannedKm: 6, missed: true }))).toBe("śr. 2 grudnia, opuszczony, plan 6 km, środa");
    expect(dayAriaLabel(day({ doneKm: 5 }))).toBe("śr. 2 grudnia, zrobione 5 km, środa");
    expect(dayAriaLabel(day({ free: true }))).toBe("śr. 2 grudnia, wolne, środa");
  });

  it("adds the logged-meals note to the label", () => {
    expect(dayAriaLabel(day({ doneKm: 5, mealsLogged: true }))).toBe("śr. 2 grudnia, zrobione 5 km, posiłki zapisane, środa");
  });

  it("marks today in the label", () => {
    expect(dayAriaLabel(day({ isToday: true, free: true }))).toBe("śr. 2 grudnia, wolne, dziś, środa");
  });

  it("a day with a finished strength session is not called free", () => {
    expect(dayAriaLabel(day({ trained: true }))).toBe("śr. 2 grudnia, trening zrobiony, środa");
    expect(dayAriaLabel(day({ trained: true, doneKm: 5 }))).toBe("śr. 2 grudnia, zrobione 5 km, środa");
  });

  it("names the session, its code and the strength of the day", () => {
    const sessions = [{ name: "Bieg progowy", code: "P1", race: false }];
    expect(dayAriaLabel(day({ plannedKm: 10, sessions, strength: [{ label: "A", done: false }] }))).toBe("śr. 2 grudnia, P1 Bieg progowy, plan 10 km, Siła A, środa");
    expect(dayAriaLabel(day({ strength: [{ label: "B", done: true }], trained: true }))).toBe("śr. 2 grudnia, Siła B · zrobiona, środa");
  });

  it("says that a race is a race, as its badge does", () => {
    expect(dayAriaLabel(day({ sessions: [{ name: "Bieg testowy", code: null, race: true }] }))).toBe("śr. 2 grudnia, Start Bieg testowy, środa");
  });

  it("links an unplanned run to the journal and every other day to the plan on that date", () => {
    expect(dayHref(day({ doneKm: 3 }))).toBe("/app/dziennik");
    expect(dayHref(day({ plannedKm: 3 }))).toBe("/app/plan?dzien=2026-12-02");
    expect(dayHref(day({ doneKm: 3, sessions: [{ name: "x", code: null, race: false }] }))).toBe("/app/plan?dzien=2026-12-02");
  });
});

describe("WeekView print", () => {
  it("has a Polish print button label", () => {
    expect(t("dashboard.week.print")).toBe("Drukuj / zapisz jako PDF");
  });
});
