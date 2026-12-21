import { describe, expect, it } from "vitest";
import { type ImportedWorkout } from "./health-import";
import { classifyImportedWorkouts, importableExternalIds, summarizeImportClassification } from "./import-classify";

const w = (externalId: string, startIso: string, distanceM: number | null): ImportedWorkout => ({
  source: "apple_health", externalId, sport: "run", day: startIso.slice(0, 10), startIso, durationS: 1800, distanceM, avgHr: null,
});

describe("classifyImportedWorkouts", () => {
  const known = [
    { id: "k1", startedAt: "2026-11-03T07:00:00Z", distanceM: 10_000 },
    { id: "k2", startedAt: "2026-11-04T07:00:00Z", distanceM: null },
  ];

  it("classifies new, duplicate and conflict", () => {
    const c = classifyImportedWorkouts(
      [
        w("a", "2026-11-03T07:02:00Z", 10_100), // within 5 min, 1 % apart
        w("b", "2026-11-03T07:01:00Z", 12_000), // same time, different distance
        w("c", "2026-11-05T07:00:00Z", 5_000), // nothing known
        w("d", "2026-11-04T07:00:30Z", 5_000), // known has no distance
        w("e", "2026-11-03T07:10:00Z", 10_000), // too far in time
      ],
      known,
    );
    expect(c.rows.map((r) => r.status)).toEqual(["duplicate", "conflict", "new", "conflict", "new"]);
    expect(c.rows[0]!.matchId).toBe("k1");
    expect(c.counts).toEqual({ new: 2, duplicate: 1, conflict: 2 });
  });

  it("never writes or mutates; ids to import are new rows plus resolved conflicts", () => {
    const c = classifyImportedWorkouts([w("a", "2026-11-03T07:02:00Z", 10_100), w("b", "2026-11-05T07:00:00Z", 1000), w("d", "2026-11-04T07:00:30Z", 5000)], known);
    expect(importableExternalIds(c)).toEqual(["b"]);
    expect(importableExternalIds(c, new Set(["d"]))).toEqual(["b", "d"]);
  });

  it("empty input and summary wording", () => {
    expect(classifyImportedWorkouts([], known).summary).toBe("W pliku nie ma treningów do zaimportowania.");
    expect(summarizeImportClassification({ new: 3, duplicate: 1, conflict: 0 })).toBe(
      "Znaleziono 4 treningi: 3 nowe, 1 duplikat, 0 do sprawdzenia. Nic nie zapisujemy, dopóki nie potwierdzisz.",
    );
  });
});
