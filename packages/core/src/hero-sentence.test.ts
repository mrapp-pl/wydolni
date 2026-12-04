import { describe, expect, it } from "vitest";
import { HERO_SENTENCE_DEFAULT, heroSentence } from "./hero-sentence";
import { formatDuration, formatPace } from "./time";

describe("heroSentence", () => {
  it("default 10 km in 50:00 is 5:00 per km with a marathon around 3:50", () => {
    const r = heroSentence(HERO_SENTENCE_DEFAULT.distanceKm, HERO_SENTENCE_DEFAULT.timeSeconds);
    expect(r).not.toBeNull();
    expect(formatPace(r!.paceSecPerKm)).toBe("5:00");
    expect(r!.marathonSeconds!).toBeGreaterThan(3.6 * 3600);
    expect(r!.marathonSeconds!).toBeLessThan(4.1 * 3600);
    expect(formatDuration(r!.marathonSeconds!)).not.toMatch(/:60/);
  });
  it("rejects empty, non-positive and absurd input", () => {
    expect(heroSentence(0, 3000)).toBeNull();
    expect(heroSentence(10, 0)).toBeNull();
    expect(heroSentence(Number.NaN, 3000)).toBeNull();
    expect(heroSentence(500, 3000)).toBeNull();
  });
  it("has no marathon prediction for a marathon-length run", () => {
    expect(heroSentence(42.195, 4 * 3600)?.marathonSeconds ?? null).toBeNull();
  });
});
