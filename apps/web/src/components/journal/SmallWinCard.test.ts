import { describe, expect, it } from "vitest";
import { detectWins, type SmallWin } from "@wydolni/core/small-wins";
import { winText } from "./SmallWinCard";

const run = (id: string, day: string, km: number) => ({
  id,
  local_date: day,
  started_at: `${day}T07:00:00Z`,
  sport: "run" as const,
  distance_m: km * 1000,
  duration_s: km * 360,
  source: "manual",
});

describe("winText", () => {
  it("renders every win kind with its number and no unresolved placeholders", () => {
    const kinds: SmallWin["kind"][] = ["first_activity", "distance_record", "longest_session", "comeback", "week_count", "streak_milestone"];
    for (const kind of kinds) {
      const text = winText({ kind, priority: 0, message: "", value: 3 });
      expect(text).not.toMatch(/\{|journal\.win/);
    }
    expect(winText({ kind: "comeback", priority: 3, message: "", value: 20 })).toContain("20");
  });

  it("matches the sentence produced by detectWins", () => {
    const win = detectWins([run("a", "2026-11-01", 5)], run("b", "2026-11-30", 5))[0]!;
    expect(win.kind).toBe("comeback");
    expect(winText(win)).toBe(win.message);
  });
});
