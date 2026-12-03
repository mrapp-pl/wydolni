import { describe, expect, it } from "vitest";
import { RESEND_COOLDOWN_SECONDS } from "./account";
import { ALTITUDE_PCT_PER_100M, ALTITUDE_THRESHOLD_M } from "./altitude-pace";
import { HEIGHT_CM_MAX, HEIGHT_CM_MIN } from "./athlete";
import { COOPER_RANGE_M, PREDICTION_RANGE_KM } from "./calculators";
import { DECLINE_THRESHOLD, IMPROVE_THRESHOLD } from "./fitness-update";
import { PACE_GROUPS_MAX, PACE_GROUPS_MIN } from "./pace-groups";
import { SHORTLIST_MAX } from "./race-shortlist";
import { RELATED_MAX } from "./related-content";
import { WEEKLY_SLOTS_MAX } from "./weekly-slots-ics";

// Every exported *_RANGE constant is discovered automatically, so a new one is covered without editing this file.
const modules = (import.meta as unknown as { glob: (patterns: string[], options: { eager: true }) => Record<string, Record<string, unknown>> }).glob(
  ["./*.ts", "!./*.test.ts"],
  { eager: true },
);

type Bounds = { min?: number; max?: number };

/** Collects every `{ min, max }` leaf in a range object, with its path. */
function collectBounds(value: unknown, path: string, out: Array<[string, Bounds]>): void {
  if (typeof value !== "object" || value === null) return;
  const keys = Object.keys(value);
  const isLeaf = keys.length > 0 && keys.every((k) => k === "min" || k === "max");
  if (isLeaf) {
    out.push([path, value as Bounds]);
    return;
  }
  for (const key of keys) collectBounds((value as Record<string, unknown>)[key], `${path}.${key}`, out);
}

const ranges: Array<[string, Bounds]> = [];
for (const [file, mod] of Object.entries(modules)) {
  for (const [name, value] of Object.entries(mod)) {
    if (/_RANGE(_[A-Z]+)?$/.test(name)) collectBounds(value, `${file}:${name}`, ranges);
  }
}

describe("exported *_RANGE constants", () => {
  it("are discovered (guards the glob itself)", () => {
    expect(ranges.length).toBeGreaterThan(40);
  });

  it.each(ranges)("%s has finite bounds with min < max", (_path, b) => {
    if (b.min !== undefined) expect(Number.isFinite(b.min)).toBe(true);
    if (b.max !== undefined) expect(Number.isFinite(b.max)).toBe(true);
    if (b.min !== undefined && b.max !== undefined) expect(b.min).toBeLessThan(b.max);
  });
});

describe("named domain constants", () => {
  it("altitude model", () => {
    expect(ALTITUDE_THRESHOLD_M).toBe(600);
    expect(ALTITUDE_PCT_PER_100M).toBe(0.35);
  });

  it("height bounds", () => {
    expect(HEIGHT_CM_MIN).toBe(120);
    expect(HEIGHT_CM_MAX).toBe(230);
    expect(HEIGHT_CM_MIN).toBeLessThan(HEIGHT_CM_MAX);
  });

  it("prediction and Cooper ranges", () => {
    expect(PREDICTION_RANGE_KM.min).toBe(1.5);
    expect(PREDICTION_RANGE_KM.max).toBeCloseTo(42.195, 3);
    expect(COOPER_RANGE_M).toEqual({ min: 800, max: 5000 });
  });

  it("resend cooldown is one minute", () => {
    expect(RESEND_COOLDOWN_SECONDS).toBe(60);
  });

  it("fitness update thresholds are positive fractions, decline stricter than improvement", () => {
    expect(IMPROVE_THRESHOLD).toBe(0.02);
    expect(DECLINE_THRESHOLD).toBe(0.04);
    expect(DECLINE_THRESHOLD).toBeGreaterThan(IMPROVE_THRESHOLD);
  });

  it("small list limits", () => {
    expect(PACE_GROUPS_MIN).toBe(2);
    expect(PACE_GROUPS_MAX).toBe(5);
    expect(WEEKLY_SLOTS_MAX).toBe(7);
    expect(SHORTLIST_MAX).toBe(50);
    expect(RELATED_MAX).toBe(3);
  });
});
