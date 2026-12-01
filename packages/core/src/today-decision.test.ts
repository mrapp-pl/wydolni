import { describe, expect, it } from "vitest";
import {
  DECISION_TABLE,
  ENERGY_OPTIONS,
  TIME_OPTIONS,
  WEATHER_OPTIONS,
  todayDecision,
  type DecisionKind,
  type EnergyLevel,
  type TimeAvailable,
  type WeatherLevel,
} from "./today-decision";

// Oczekiwane wyniki spisane niezależnie od implementacji: [czas, energia, pogoda] → wariant.
const EXPECTED: readonly [TimeAvailable, EnergyLevel, WeatherLevel, DecisionKind][] = [
  ["none", "low", "good", "rest"], ["none", "low", "bad", "rest"],
  ["none", "ok", "good", "rest"], ["none", "ok", "bad", "rest"],
  ["none", "high", "good", "rest"], ["none", "high", "bad", "rest"],
  ["short", "low", "good", "walk"], ["short", "low", "bad", "rest"],
  ["short", "ok", "good", "minimum"], ["short", "ok", "bad", "minimum"],
  ["short", "high", "good", "minimum"], ["short", "high", "bad", "minimum"],
  ["medium", "low", "good", "walk"], ["medium", "low", "bad", "rest"],
  ["medium", "ok", "good", "full"], ["medium", "ok", "bad", "minimum"],
  ["medium", "high", "good", "full"], ["medium", "high", "bad", "full"],
  ["long", "low", "good", "walk"], ["long", "low", "bad", "rest"],
  ["long", "ok", "good", "full"], ["long", "ok", "bad", "minimum"],
  ["long", "high", "good", "full"], ["long", "high", "bad", "full"],
];

describe("todayDecision", () => {
  it("tabela obejmuje wszystkie 24 kombinacje", () => {
    expect(EXPECTED).toHaveLength(TIME_OPTIONS.length * ENERGY_OPTIONS.length * WEATHER_OPTIONS.length);
    expect(Object.keys(DECISION_TABLE)).toHaveLength(24);
  });

  it.each(EXPECTED)("%s / %s / %s → %s", (time, energy, weather, kind) => {
    expect(todayDecision(time, energy, weather).kind).toBe(kind);
  });

  it("minuty zgodne z wariantem", () => {
    expect(todayDecision("long", "high", "good").minutes).toBeNull();
    expect(todayDecision("short", "ok", "good").minutes).toBe(10);
    expect(todayDecision("short", "low", "good").minutes).toBe(20);
    expect(todayDecision("none", "ok", "good").minutes).toBe(0);
  });

  it("brak czasu zawsze oznacza dzień wolny", () => {
    for (const e of ENERGY_OPTIONS) for (const w of WEATHER_OPTIONS) expect(todayDecision("none", e, w).kind).toBe("rest");
  });

  it("niższa energia nigdy nie daje cięższego wariantu", () => {
    const rank: Record<DecisionKind, number> = { rest: 0, walk: 1, minimum: 2, full: 3 };
    for (const t of TIME_OPTIONS) for (const w of WEATHER_OPTIONS) {
      const low = rank[todayDecision(t, "low", w).kind];
      const high = rank[todayDecision(t, "high", w).kind];
      expect(low).toBeLessThanOrEqual(high);
    }
  });

  it("nieznane odpowiedzi → najłagodniejszy wariant (spacer), bez wyjątku", () => {
    expect(todayDecision("x" as TimeAvailable, "ok", "good").kind).toBe("walk");
    expect(todayDecision("long", undefined as unknown as EnergyLevel, "good").kind).toBe("walk");
  });

  it("teksty bez moralizowania i słów medycznych", () => {
    const banned = /ból|objaw|leń|powinie|musis|wstyd|wina|lekarz|chorob/i;
    for (const [t, e, w] of EXPECTED) {
      expect(todayDecision(t, e, w).message).not.toMatch(banned);
    }
  });
});
