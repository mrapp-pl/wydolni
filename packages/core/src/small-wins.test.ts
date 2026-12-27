import { describe, expect, it } from "vitest";
import type { RecordActivity } from "./records";
import { CLIMB_WIN, detectWins, topWinFor } from "./small-wins";

let n = 0;
const act = (date: string, km: number, min: number, extra: Partial<RecordActivity> = {}): RecordActivity => ({
  id: `a${++n}`,
  local_date: date,
  started_at: `${date}T08:00:00.000Z`,
  sport: "run",
  distance_m: km * 1000,
  duration_s: min * 60,
  source: "manual",
  ...extra,
});
const kinds = (h: RecordActivity[], a: RecordActivity) => detectWins(h, a).map((w) => w.kind);

describe("detectWins", () => {
  it("pusta historia → pierwszy trening", () => {
    expect(kinds([], act("2026-11-02", 3, 25))).toEqual(["first_activity"]);
  });

  it("najdłuższy trening do tej pory; remis nie jest wygraną", () => {
    const h = [act("2026-11-02", 5, 40), act("2026-11-03", 4, 30)];
    expect(kinds(h, act("2026-11-04", 6, 50))).toContain("longest_session");
    const tie = detectWins(h, act("2026-11-05", 5, 40)).map((w) => w.kind);
    expect(tie).not.toContain("longest_session");
  });

  it("kolejny trening w tygodniu, reset w nowym tygodniu (pon–nd)", () => {
    const h = [act("2026-11-02", 5, 40), act("2026-11-04", 5, 40)];
    const w = detectWins(h, act("2026-11-08", 3, 20)).find((x) => x.kind === "week_count");
    expect(w?.value).toBe(3);
    expect(kinds(h, act("2026-11-09", 3, 20))).not.toContain("week_count");
  });

  it("powrót po przerwie ≥ 14 dni", () => {
    const w = detectWins([act("2026-10-01", 5, 40)], act("2026-10-20", 3, 20)).find((x) => x.kind === "comeback");
    expect(w?.value).toBe(19);
    expect(kinds([act("2026-10-10", 5, 40)], act("2026-10-20", 3, 20))).not.toContain("comeback");
  });

  it("nowy rekord dystansu jest pierwszy w kolejności", () => {
    const h = [act("2026-10-01", 5, 30), act("2026-10-05", 5, 28)];
    const wins = detectWins(h, act("2026-10-10", 5, 26));
    expect(wins[0]?.kind).toBe("distance_record");
  });

  it("wiersze Stravy są pomijane w historii i jako aktywność", () => {
    const strava = act("2026-11-01", 20, 120, { source: "strava" });
    expect(kinds([strava], act("2026-11-02", 3, 20))).toEqual(["first_activity"]);
    expect(detectWins([], strava)).toEqual([]);
  });

  it("aktywność w historii (to samo id) nie liczy się jako poprzednia", () => {
    const a = act("2026-11-02", 3, 25);
    expect(kinds([a], a)).toEqual(["first_activity"]);
  });

  it("komunikaty są pozytywne i bez oceny tempa", () => {
    const all = detectWins([act("2026-09-01", 2, 20)], act("2026-11-02", 9, 70)).map((w) => w.message).join(" ");
    expect(all).not.toMatch(/wolno|słab|zbyt|tempo/i);
  });
});

describe("streak_milestone", () => {
  const weekly = (starts: string[]) => starts.map((d) => act(d, 5, 30));
  const three = weekly(["2026-11-02", "2026-11-09", "2026-11-16"]);

  it("pierwszy trening 4. tygodnia z rzędu → kamień milowy", () => {
    const win = detectWins(three, act("2026-11-24", 5, 30)).find((w) => w.kind === "streak_milestone");
    expect(win?.value).toBe(4);
  });
  it("drugi trening tego samego tygodnia nie powtarza wygranej", () => {
    const hist = [...three, act("2026-11-23", 5, 30)];
    expect(kinds(hist, act("2026-11-26", 5, 30))).not.toContain("streak_milestone");
  });
  it("seria 3 tygodni albo przerwa w serii → brak", () => {
    expect(kinds(weekly(["2026-11-02", "2026-11-09"]), act("2026-11-17", 5, 30))).not.toContain("streak_milestone");
    expect(kinds(weekly(["2026-11-02", "2026-11-09", "2026-11-23"]), act("2026-11-30", 5, 30))).not.toContain("streak_milestone");
  });
  it("trening ze Stravy nie liczy się do serii", () => {
    const hist = [...weekly(["2026-11-02", "2026-11-09"]), act("2026-11-16", 5, 30, { source: "strava" })];
    expect(kinds(hist, act("2026-11-24", 5, 30))).not.toContain("streak_milestone");
  });
  it("8 tygodni z rzędu → kamień milowy", () => {
    const seven = weekly(["2026-10-05", "2026-10-12", "2026-10-19", "2026-10-26", "2026-11-02", "2026-11-09", "2026-11-16"]);
    expect(detectWins(seven, act("2026-11-23", 5, 30)).find((w) => w.kind === "streak_milestone")?.value).toBe(8);
  });
});

describe("topWinFor", () => {
  const mk = (id: string, day: string, km: number) => ({
    id,
    local_date: day,
    started_at: `${day}T07:00:00Z`,
    sport: "run" as const,
    distance_m: km * 1000,
    duration_s: km * 360,
    source: "manual",
  });

  it("returns the first win of the listed activity", () => {
    const all = [mk("a", "2026-11-01", 5), mk("b", "2026-11-30", 5)];
    expect(topWinFor(all, "b")?.kind).toBe("comeback");
  });

  it("returns null for an unknown id and for Strava rows", () => {
    expect(topWinFor([mk("a", "2026-11-01", 5)], "zzz")).toBeNull();
    expect(topWinFor([{ ...mk("a", "2026-11-01", 5), source: "strava" }], "a")).toBeNull();
  });
});

describe("climb_record (#2231)", () => {
  const hill = (date: string, gain: number | null, extra: Partial<RecordActivity> = {}) => act(date, 10, 60, { elevation_gain_m: gain, ...extra });
  const base = [hill("2026-11-02", 120), hill("2026-11-09", 300), hill("2026-11-16", 200), hill("2026-11-20", null)];

  it("most climbing among the runs of the last 12 weeks with elevation data", () => {
    const win = detectWins(base, hill("2026-12-01", 340.4)).find((w) => w.kind === "climb_record");
    expect(win).toMatchObject({ value: 340, message: "Najwięcej w górę od 12 tygodni — 340 m!" });
  });

  it("no win when tied or lower, under 100 m, with too few runs, or for a non-run", () => {
    expect(kinds(base, hill("2026-12-01", 300))).not.toContain("climb_record");
    expect(kinds([hill("2026-11-02", 20), hill("2026-11-09", 30), hill("2026-11-16", 40)], hill("2026-12-01", CLIMB_WIN.minGainM - 1))).not.toContain("climb_record");
    expect(kinds(base.slice(0, 2), hill("2026-12-01", 900))).not.toContain("climb_record");
    expect(kinds(base, hill("2026-12-01", 900, { sport: "ride" }))).not.toContain("climb_record");
    expect(kinds(base, hill("2026-12-01", 900, { sport: "hike" }))).not.toContain("climb_record");
    expect(kinds([...base.slice(0, 2), hill("2026-11-16", 0)], hill("2026-12-01", 900))).not.toContain("climb_record");
  });

  it("ignores runs older than 12 weeks, Strava rows and hikes", () => {
    const withOld = [...base, hill("2026-11-22", 1200, { sport: "hike" }), hill("2026-08-01", 2000), hill("2026-11-25", 5000, { source: "strava" })];
    expect(kinds(withOld, hill("2026-12-01", 340))).toContain("climb_record");
  });
});
