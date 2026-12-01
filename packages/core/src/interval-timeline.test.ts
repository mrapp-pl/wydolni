import { describe, expect, it } from "vitest";
import {
  INTERVAL_TEMPLATES,
  intervalDurationS,
  intervalTemplateById,
  intervalTimeline,
  intervalWorkoutFromParams,
  intervalWorkoutToParams,
  phaseAt,
  validIntervalWorkout,
  type IntervalWorkout,
} from "./interval-timeline";

const six: IntervalWorkout = { warmupS: 600, cooldownS: 300, blocks: [{ reps: 6, workS: 180, recoverS: 90, recovery: "jog" }] };

describe("intervalTimeline", () => {
  it("6 × 3 min / 90 s: rozgrzewka + 6 odcinków + 5 przerw + schłodzenie, bez przerwy po ostatnim odcinku", () => {
    const tl = intervalTimeline(six);
    expect(tl.reps).toBe(6);
    expect(tl.totalS).toBe(600 + 6 * 180 + 5 * 90 + 300);
    expect(tl.segments.filter((s) => s.phase === "work")).toHaveLength(6);
    expect(tl.segments.filter((s) => s.phase === "jog")).toHaveLength(5);
    expect(tl.segments.at(-2)?.phase).toBe("work");
    expect(tl.segments.at(-1)?.phase).toBe("cooldown");
  });

  it("odcinki są ciągłe i numerowane przez cały trening (piramida)", () => {
    const tl = intervalTimeline(INTERVAL_TEMPLATES.find((t) => t.id === "pyramid")!.workout);
    expect(tl.reps).toBe(5);
    expect(tl.segments.filter((s) => s.phase === "work").map((s) => s.rep)).toEqual([1, 2, 3, 4, 5]);
    tl.segments.forEach((s, i) => {
      if (i > 0) expect(s.startS).toBe(tl.segments[i - 1]!.endS);
    });
    expect(tl.segments.at(-1)!.endS).toBe(tl.totalS);
  });

  it("przerwa o długości 0 i brak rozgrzewki nie tworzą pustych odcinków", () => {
    const tl = intervalTimeline({ warmupS: 0, cooldownS: 0, blocks: [{ reps: 3, workS: 30, recoverS: 0, recovery: "rest" }] });
    expect(tl.segments.map((s) => s.phase)).toEqual(["work", "work", "work"]);
    expect(intervalDurationS({ warmupS: 0, cooldownS: 0, blocks: [{ reps: 3, workS: 30, recoverS: 0, recovery: "rest" }] })).toBe(90);
  });

  it("przerwa typu rest daje fazę „rest”", () => {
    const tl = intervalTimeline(INTERVAL_TEMPLATES.find((t) => t.id === "8x30s")!.workout);
    expect(tl.segments.some((s) => s.phase === "rest")).toBe(true);
    expect(tl.segments.some((s) => s.phase === "jog")).toBe(false);
  });
});

describe("phaseAt", () => {
  const tl = intervalTimeline(six);
  it("granica należy do następnego odcinka", () => {
    expect(phaseAt(tl, 0)).toMatchObject({ phase: "warmup", remainingS: 600, next: "work" });
    expect(phaseAt(tl, 599.9).phase).toBe("warmup");
    expect(phaseAt(tl, 600)).toMatchObject({ phase: "work", rep: 1, remainingS: 180, next: "jog" });
    expect(phaseAt(tl, 780)).toMatchObject({ phase: "jog", rep: 1 });
  });
  it("po końcu, dla ujemnych i NaN", () => {
    expect(phaseAt(tl, tl.totalS)).toMatchObject({ done: true, phase: null, totalProgress: 1 });
    expect(phaseAt(tl, -5).phase).toBe("warmup");
    expect(phaseAt(tl, Number.NaN).phase).toBe("warmup");
  });
  it("postęp rośnie od 0 do 1", () => {
    expect(phaseAt(tl, tl.totalS / 2).totalProgress).toBeCloseTo(0.5);
  });
});

describe("zapis w adresie", () => {
  it("round-trip dla wszystkich szablonów", () => {
    for (const t of INTERVAL_TEMPLATES) {
      expect(validIntervalWorkout(t.workout)).toBe(true);
      const p = intervalWorkoutToParams(t.workout);
      expect(intervalWorkoutFromParams(p)).toEqual(t.workout);
    }
  });
  it("błędne i obce wartości dają null", () => {
    expect(intervalWorkoutFromParams({})).toBeNull();
    expect(intervalWorkoutFromParams({ b: "abc" })).toBeNull();
    expect(intervalWorkoutFromParams({ b: "6x180-90x" })).toBeNull();
    expect(intervalWorkoutFromParams({ b: "6x180-90j", u: "-1" })).toBeNull();
    expect(intervalWorkoutFromParams({ b: "0x180-90j" })).toBeNull();
    expect(intervalWorkoutFromParams({ b: "31x180-90j" })).toBeNull();
    expect(intervalWorkoutFromParams({ b: "6x2-90j" })).toBeNull();
    expect(intervalWorkoutFromParams({ b: "6x1801-90j" })).toBeNull();
    expect(intervalWorkoutFromParams({ b: "<script>" })).toBeNull();
  });
  it("odrzuca trening dłuższy niż 3 godziny i za dużo bloków", () => {
    expect(intervalWorkoutFromParams({ b: "30x1800-60j" })).toBeNull();
    expect(intervalWorkoutFromParams({ b: Array(13).fill("1x60-60j").join("_") })).toBeNull();
  });
  it("domyślna rozgrzewka i schłodzenie, gdy brak u i d", () => {
    expect(intervalWorkoutFromParams({ b: "6x180-90j" })).toEqual(six);
  });
  it("szablon po id: nieznany id daje pierwszy", () => {
    expect(intervalTemplateById("pyramid").id).toBe("pyramid");
    expect(intervalTemplateById("zly").id).toBe(INTERVAL_TEMPLATES[0]!.id);
    expect(intervalTemplateById(null).id).toBe(INTERVAL_TEMPLATES[0]!.id);
  });
});
