import { describe, expect, it } from "vitest";
import { glossarySortKey } from "./glossary";
import { START_CARD_DISTANCES, START_CARD_DISTANCE_KM } from "./start-card-url";
import { SLOPE_GRADE_RANGE, SLOPE_WALK_GRADE, TREADMILL_GRADE_RANGE, TREADMILL_SPEED_RANGE_KMH } from "./treadmill";
import { COMPLIANCE_BANDS, SHIELD_EVERY_WEEKS } from "./week-recap";
import { INTERVAL_LIMITS, DEFAULT_COOLDOWN_S, DEFAULT_WARMUP_S } from "./interval-timeline";
import { COUCH_CHALLENGE_SESSIONS, COUCH_CHALLENGE_WEEKS } from "./couch-challenge";

describe("glossarySortKey", () => {
  it("mapuje polskie litery tuż po łacińskich odpowiednikach", () => {
    const [a, ą, b] = glossarySortKey("aąb");
    expect(a).toBeLessThan(ą!);
    expect(ą).toBeLessThan(b!);
    const [l, ł, m] = glossarySortKey("lłm");
    expect(l).toBeLessThan(ł!);
    expect(ł).toBeLessThan(m!);
  });

  it("ignoruje wielkość liter, spacja jest najmniejsza, znaki spoza alfabetu liczą się 100", () => {
    expect(glossarySortKey("AĄ")).toEqual(glossarySortKey("aą"));
    expect(glossarySortKey(" ")).toEqual([0]);
    expect(glossarySortKey("1-")).toEqual([100, 100]);
    expect(glossarySortKey("")).toEqual([]);
  });
});

describe("stałe domenowe — spójność", () => {
  it("karta startowa ma dystans w km dla każdego dystansu, rosnąco", () => {
    const km = START_CARD_DISTANCES.map((d) => START_CARD_DISTANCE_KM[d]);
    expect(km.every((k) => k > 0)).toBe(true);
    expect([...km].sort((x, y) => x - y)).toEqual(km);
    expect(START_CARD_DISTANCE_KM.marathon).toBe(42.195);
  });

  it("zakresy bieżni i nachylenia są poprawne", () => {
    expect(TREADMILL_GRADE_RANGE.min).toBeLessThan(TREADMILL_GRADE_RANGE.max);
    expect(TREADMILL_SPEED_RANGE_KMH.min).toBeLessThan(TREADMILL_SPEED_RANGE_KMH.max);
    expect(SLOPE_GRADE_RANGE.min).toBe(-SLOPE_GRADE_RANGE.max);
    expect(SLOPE_WALK_GRADE).toBeLessThanOrEqual(SLOPE_GRADE_RANGE.max);
  });

  it("pasma zgodności są zagnieżdżone (good wewnątrz close, wokół 1)", () => {
    const { good, close } = COMPLIANCE_BANDS;
    expect(close[0]).toBeLessThan(good[0]);
    expect(good[0]).toBeLessThan(1);
    expect(good[1]).toBeGreaterThan(1);
    expect(good[1]).toBeLessThan(close[1]);
    expect(SHIELD_EVERY_WEEKS).toBeGreaterThan(0);
  });

  it("limity interwałów mieszczą domyślną rozgrzewkę i schłodzenie", () => {
    expect(DEFAULT_WARMUP_S).toBeLessThanOrEqual(INTERVAL_LIMITS.maxWarmupS);
    expect(DEFAULT_COOLDOWN_S).toBeGreaterThan(0);
    expect(INTERVAL_LIMITS.minWorkS).toBeLessThan(INTERVAL_LIMITS.maxWorkS);
    expect(INTERVAL_LIMITS.maxWorkS).toBeLessThanOrEqual(INTERVAL_LIMITS.maxTotalS);
  });

  it("wyzwanie od zera ma 3 sesje tygodniowo", () => {
    expect(COUCH_CHALLENGE_SESSIONS).toBe(COUCH_CHALLENGE_WEEKS * 3);
  });
});
