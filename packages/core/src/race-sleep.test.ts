import { describe, expect, it } from "vitest";
import { addDays } from "./calendar";
import { raceWeekSleep } from "./race-sleep";

const TODAY = "2026-12-16";
/** `recent` hours for TODAY, TODAY-1, …; then 28 baseline nights at `usual`. */
function nights(recent: readonly (number | null)[], usual = 7.5) {
  const out: { day: string; sleepHours: number | null }[] = recent.map((h, i) => ({ day: addDays(TODAY, -i), sleepHours: h }));
  for (let i = 0; i < 28; i++) out.push({ day: addDays(TODAY, -(5 + i)), sleepHours: usual });
  return out;
}

describe("raceWeekSleep", () => {
  it("states short recent nights against the usual when the race is 1–7 days away", () => {
    expect(raceWeekSleep(nights([6.5, 6.5, 7, 6.5, 6.5]), "2026-12-20", TODAY)).toEqual({ avgHours: 6.6, usualHours: 7.5, diffMin: 54, nights: 5 });
  });

  it("silent at or near the usual, and below the 30-minute threshold", () => {
    expect(raceWeekSleep(nights([7.5, 7.4, 7.6, 7.5, 7.5]), "2026-12-20", TODAY)).toBeNull();
    expect(raceWeekSleep(nights([7.1, 7, 7.1, 7, 7.1]), "2026-12-20", TODAY)).toBeNull();
  });

  it("only between 7 days and the day before the race", () => {
    const short = nights([6, 6, 6, 6, 6]);
    expect(raceWeekSleep(short, "2026-12-17", TODAY)).not.toBeNull();
    expect(raceWeekSleep(short, "2026-12-23", TODAY)).not.toBeNull();
    expect(raceWeekSleep(short, TODAY, TODAY)).toBeNull();
    expect(raceWeekSleep(short, "2026-12-24", TODAY)).toBeNull();
    expect(raceWeekSleep(short, "2026-12-10", TODAY)).toBeNull();
  });

  it("needs 4 recent nights and 10 baseline nights; invalid values are ignored", () => {
    expect(raceWeekSleep(nights([6, null, 6, null, 6]), "2026-12-20", TODAY)).toBeNull();
    const thin = nights([6, 6, 6, 6, 6]).slice(0, 14);
    expect(raceWeekSleep(thin, "2026-12-20", TODAY)).toBeNull();
    expect(raceWeekSleep(nights([6, 6, 6, 6, 40]), "2026-12-20", TODAY)?.nights).toBe(4);
    expect(raceWeekSleep(nights([6, 6, 6, 6, 6]), "not-a-date", TODAY)).toBeNull();
  });
});
