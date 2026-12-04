import { describe, expect, it } from "vitest";
import { FEATURED_EXAMPLE_IDS, HERO_SENTENCE_DEFAULT, calcExample, heroSentence } from "./calc-examples";
import { formatDuration, formatPace } from "./time";

describe("calcExample", () => {
  it("has a result for every featured tool", () => {
    for (const id of FEATURED_EXAMPLE_IDS) expect(calcExample(id), id).not.toBeNull();
  });
  it("10 km in 50:00 is 5:00 per km, and 30 km with 1200 m up is 42 km-effort", () => {
    expect(calcExample("pace")).toBe("5:00");
    expect(calcExample("kmEffort")).toBe("42");
  });
  it("never prints 60 seconds", () => {
    for (const id of FEATURED_EXAMPLE_IDS) expect(calcExample(id)).not.toMatch(/:60/);
  });
});

describe("heroSentence", () => {
  it("default 10 km in 50:00 is 5:00 per km with a marathon around 3:50", () => {
    const r = heroSentence(HERO_SENTENCE_DEFAULT.distanceKm, HERO_SENTENCE_DEFAULT.timeSeconds);
    expect(r).not.toBeNull();
    expect(formatPace(r!.paceSecPerKm)).toBe("5:00");
    expect(r!.marathonSeconds).not.toBeNull();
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
    const r = heroSentence(42.195, 4 * 3600);
    expect(r?.marathonSeconds ?? null).toBeNull();
  });
});
