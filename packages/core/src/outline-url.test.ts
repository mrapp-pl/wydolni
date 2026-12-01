import { describe, expect, it } from "vitest";
import { DEFAULT_OUTLINE_STATE, outlineFromState, parseOutlineState, serializeOutlineState } from "./outline-url";

const q = (s: string) => new URLSearchParams(s);

describe("outline-url (#1272)", () => {
  it("empty params give the defaults", () => {
    expect(parseOutlineState(q(""))).toEqual(DEFAULT_OUTLINE_STATE);
  });
  it("round-trips a state", () => {
    const s = { startTime: "07:30", warmupMin: 20, reps: 8, distanceM: 800, paceSPerKm: 255, restS: 120, cooldownMin: 5 };
    expect(parseOutlineState(q(serializeOutlineState(s)))).toEqual(s);
  });
  it("replaces junk and out-of-range values with defaults", () => {
    const s = parseOutlineState(q("s=25:99&w=0&n=abc&d=99999&p=10&r=-5&c=1e3"));
    expect(s).toEqual(DEFAULT_OUTLINE_STATE);
  });
  it("pads a single-digit hour", () => {
    expect(parseOutlineState(q("s=7:05")).startTime).toBe("07:05");
  });
  it("default timeline: 15 + 6×400 m at 4:30 with 90 s rests + 10 min", () => {
    const tl = outlineFromState(DEFAULT_OUTLINE_STATE)!;
    expect(tl.rows.map((r) => r.kind)).toEqual(["warmup", "main", "cooldown"]);
    // main: 6 × 108 s + 5 × 90 s = 1098 s
    expect(tl.rows[1]!.durationS).toBe(1098);
    expect(tl.rows[0]!.start).toBe("18:00");
    expect(tl.totalS).toBe(900 + 1098 + 600);
  });
  it("returns null for an invalid state", () => {
    expect(outlineFromState({ ...DEFAULT_OUTLINE_STATE, reps: 0 })).toBeNull();
  });
});
