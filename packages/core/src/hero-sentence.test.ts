import { describe, expect, it } from "vitest";
import { HERO_SENTENCE_DEFAULT, heroSentence } from "./hero-sentence";
import { parseClock, parseDecimal } from "./calculators";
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
  it("rejects paces outside 2:00-30:00 per km", () => {
    expect(heroSentence(10, 60)).toBeNull(); // 0:06 /km
    expect(heroSentence(10, 1199)).toBeNull(); // just under 2:00 /km
    expect(heroSentence(10, 1200)).not.toBeNull();
    expect(heroSentence(10, 18000)).not.toBeNull(); // 30:00 /km
    expect(heroSentence(10, 18001)).toBeNull();
  });
  it("hero inputs parsed like the other calculators: a bare number is minutes, junk is rejected", () => {
    const pace = (km: string, time: string) => {
      const d = parseDecimal(km);
      const t = parseClock(time);
      return d !== null && t !== null ? heroSentence(d, t) : null;
    };
    expect(formatPace(pace("10", "50")!.paceSecPerKm)).toBe("5:00");
    expect(formatPace(pace("10,5", "52,5")!.paceSecPerKm)).toBe("5:00");
    expect(pace("10", "1:00")).toBeNull();
    expect(pace("1e1", "50:00")).toBeNull();
    expect(pace("0x10", "50:00")).toBeNull();
  });
});
