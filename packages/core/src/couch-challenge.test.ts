import { describe, expect, it } from "vitest";
import { isoWeekday } from "./calendar";
import {
  COUCH_CHALLENGE_SESSIONS,
  couchChallenge,
  couchProgress,
  decodeCouchState,
  encodeCouchState,
  toggleCouchSession,
} from "./couch-challenge";
import { RUN_WALK_STAGES, validTrainingDays } from "./run-walk";

describe("couchChallenge", () => {
  it("4 tygodnie × 3 treningi, etapy 1–4, start w poniedziałek, ostatni trening to sprawdzian", () => {
    const c = couchChallenge({ start: "2026-12-09" }); // środa → poniedziałek 2026-12-07
    expect(c.start).toBe("2026-12-07");
    expect(c.sessions).toHaveLength(COUCH_CHALLENGE_SESSIONS);
    expect(c.sessions.map((s) => s.stage.stage)).toEqual([1, 1, 1, 2, 2, 2, 3, 3, 3, 4, 4, 4]);
    expect(c.sessions.map((s) => s.stage)).toEqual(RUN_WALK_STAGES.filter((s) => s.stage <= 4).flatMap((s) => [s, s, s]));
    expect(c.sessions.filter((s) => s.final)).toHaveLength(1);
    expect(c.sessions.at(-1)!.final).toBe(true);
    expect(c.end).toBe(c.sessions.at(-1)!.date);
    expect(c.sessions.every((s) => c.start <= s.date && s.date <= c.end)).toBe(true);
  });

  it("własne dni: zachowuje zasadę braku dwóch dni pod rząd", () => {
    const c = couchChallenge({ start: "2026-12-07", days: [1, 3, 5] });
    expect(c.sessions.slice(0, 3).map((s) => isoWeekday(s.date))).toEqual([1, 3, 5]);
    const bad = couchChallenge({ start: "2026-12-07", days: [1, 2, 3] });
    expect(validTrainingDays(bad.sessions.slice(0, 3).map((s) => isoWeekday(s.date)))).toBe(true);
  });
});

describe("kod stanu", () => {
  const state = { start: "2026-12-07", days: [2, 4, 6], done: [0, 1, 11] };

  it("round-trip", () => {
    const code = encodeCouchState(state);
    expect(code).toBe("1-20261207-246-803");
    expect(decodeCouchState(code)).toEqual(state);
    expect(decodeCouchState(encodeCouchState({ ...state, done: [] }))).toEqual({ ...state, done: [] });
  });

  it("encode porządkuje: poniedziałek startu, ignoruje złe indeksy i złe dni", () => {
    const code = encodeCouchState({ start: "2026-12-10", days: [1, 2, 3], done: [3, 3, -1, 99, 1.5] });
    expect(decodeCouchState(code)).toEqual({ start: "2026-12-07", days: [2, 4, 6], done: [3] });
  });

  it.each([
    null,
    undefined,
    "",
    "śmieci",
    "2-20261207-246-803",
    "1-20261208-246-001", // nie poniedziałek
    "1-20261340-246-001", // zła data
    "1-20261207-123-001", // dni pod rząd
    "1-20261207-642-001", // niesortowane
    "1-20261207-246-0001",
    "1-20261207-246-GGG",
    "1-20261207-246-001" + "x".repeat(50),
  ])("odrzuca zły kod %j", (raw) => {
    expect(decodeCouchState(raw as string | null | undefined)).toBeNull();
  });

  it("toggleCouchSession odhacza, cofa i ignoruje zły indeks", () => {
    expect(toggleCouchSession(state, 5).done).toEqual([0, 1, 5, 11]);
    expect(toggleCouchSession(state, 1).done).toEqual([0, 11]);
    expect(toggleCouchSession(state, 12)).toBe(state);
    expect(toggleCouchSession(state, -1)).toBe(state);
  });

  describe("couchProgress", () => {
    const c = couchChallenge({ start: "2026-12-07" });
    it("pusty stan: nic zrobione, następny to 0, brak zaległości przed startem", () => {
      expect(couchProgress(c, [], "2026-12-01")).toEqual({
        doneCount: 0, total: 12, completedWeeks: [], nextIndex: 0, missedBefore: 0, allDone: false,
      });
    });
    it("liczy zaliczone tygodnie i następny trening", () => {
      const p = couchProgress(c, [0, 1, 2, 3, 5], "2026-12-30");
      expect(p.completedWeeks).toEqual([1]);
      expect(p.nextIndex).toBe(4);
      expect(p.doneCount).toBe(5);
    });
    it("zaległości to tylko nieodhaczone treningi sprzed dziś", () => {
      const p = couchProgress(c, [0], c.sessions[3]!.date);
      expect(p.missedBefore).toBe(2);
    });
    it("komplet: allDone, nextIndex null, ignoruje złe indeksy i duplikaty", () => {
      const all = Array.from({ length: 12 }, (_, i) => i);
      const p = couchProgress(c, [...all, 99, -1, 0], "2027-01-31");
      expect(p).toMatchObject({ allDone: true, nextIndex: null, doneCount: 12, completedWeeks: [1, 2, 3, 4], missedBefore: 0 });
    });
  });
});
