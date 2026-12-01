import { describe, expect, it } from "vitest";
import { formatDuration, formatPace } from "./time";
import { formatGroupAnnouncement, groupPaces, MAX_GROUPS, MAX_REPS, staggerStarts, volumeVariants, type GroupWorkout } from "./group-session";

const workout: GroupWorkout = { reps: 5, distanceM: 1000, zone: "T10K", restS: 90 };
const r10 = (timeSeconds: number) => ({ result: { kind: "10k" as const, timeSeconds } });

describe("groupPaces", () => {
  it("dystans lub przerwa nieskończone / NaN → null (nie nieskończone czasy)", () => {
    expect(groupPaces({ ...workout, distanceM: Infinity }, [r10(2400)])).toBeNull();
    expect(groupPaces({ ...workout, distanceM: NaN }, [r10(2400)])).toBeNull();
    expect(groupPaces({ ...workout, restS: Infinity }, [r10(2400)])).toBeNull();
  });

  it("3 grupy: etykiety A/B/C, szybsza grupa ma krótszy odcinek", () => {
    const plans = groupPaces(workout, [r10(2400), r10(3000), r10(3600)])!;
    expect(plans.map((p) => p.label)).toEqual(["A", "B", "C"]);
    expect(plans[0]!.repSeconds).toBeLessThan(plans[1]!.repSeconds);
    expect(plans[1]!.repSeconds).toBeLessThan(plans[2]!.repSeconds);
    expect(plans[0]!.workSeconds).toBeCloseTo(plans[0]!.repSeconds * 5);
  });

  it("1 grupa działa", () => {
    expect(groupPaces(workout, [r10(3000)])).toHaveLength(1);
  });

  it("limity wejścia: 0 i 6 grup, złe powtórzenia, dystans, pusty wynik → null", () => {
    expect(groupPaces(workout, [])).toBeNull();
    expect(groupPaces(workout, Array.from({ length: MAX_GROUPS + 1 }, () => r10(3000)))).toBeNull();
    expect(groupPaces(workout, Array.from({ length: MAX_GROUPS }, () => r10(3000)))).toHaveLength(MAX_GROUPS);
    expect(groupPaces({ ...workout, reps: 0 }, [r10(3000)])).toBeNull();
    expect(groupPaces({ ...workout, reps: 31 }, [r10(3000)])).toBeNull();
    expect(groupPaces({ ...workout, distanceM: 0 }, [r10(3000)])).toBeNull();
    expect(groupPaces(workout, [r10(0)])).toBeNull();
  });

  it("tempo wyświetlane nigdy jako „x:60”", () => {
    for (let t = 1800; t <= 4200; t += 7) {
      const p = groupPaces(workout, [r10(t)])![0]!;
      expect(formatPace(p.paceSPerKm)).not.toMatch(/:60$/);
      expect(formatDuration(p.repSeconds)).not.toMatch(/:60$/);
    }
  });
});

describe("staggerStarts", () => {
  it("równe wyniki → opóźnienie 0", () => {
    const plans = groupPaces(workout, [r10(3000), r10(3000)])!;
    expect(staggerStarts(plans)).toEqual([0, 0]);
  });

  it("najwolniejsza startuje od razu, grupy kończą odcinek razem (do 1 s)", () => {
    const plans = groupPaces(workout, [r10(2400), r10(3000), r10(3600)])!;
    const delays = staggerStarts(plans);
    expect(delays[2]).toBe(0);
    expect(delays[0]!).toBeGreaterThan(delays[1]!);
    plans.forEach((p, i) => expect(Math.abs(delays[i]! + p.repSeconds - plans[2]!.repSeconds)).toBeLessThanOrEqual(0.5));
  });
});

describe("volumeVariants", () => {
  it("5×1000 m / 90 s: lżejszy 4 (przerwa 117 s), bazowy, mocniejszy 7", () => {
    const v = volumeVariants(workout)!;
    expect(v.map((x) => x.id)).toEqual(["lighter", "base", "stronger"]);
    expect(v[0]!.workout).toEqual({ ...workout, reps: 4, restS: 117 });
    expect(v[1]!.workout).toEqual(workout);
    expect(v[2]!.workout).toEqual({ ...workout, reps: 7 });
  });

  it("granice: mocniejszy nie przekracza MAX_REPS, lżejszy ma min. 1 powtórzenie", () => {
    expect(volumeVariants({ ...workout, reps: MAX_REPS })![2]!.workout.reps).toBe(MAX_REPS);
    expect(volumeVariants({ ...workout, reps: 1 })!.map((x) => x.workout.reps)).toEqual([1, 1, 1]);
    expect(volumeVariants({ ...workout, reps: 2 })![0]!.workout.reps).toBe(1);
  });

  it("zachowuje dystans i strefę, wszystkie strefy działają, przerwa 0 zostaje 0", () => {
    for (const zone of ["E", "THM", "T10K", "I", "R"] as const) {
      for (const x of volumeVariants({ reps: 6, distanceM: 400, zone, restS: 0 })!) {
        expect(x.workout.zone).toBe(zone);
        expect(x.workout.distanceM).toBe(400);
        expect(x.workout.restS).toBe(0);
        expect(Number.isInteger(x.workout.reps)).toBe(true);
      }
    }
  });

  it("wejście poza limitami → null i nie mutuje wejścia", () => {
    expect(volumeVariants({ ...workout, reps: 0 })).toBeNull();
    expect(volumeVariants({ ...workout, reps: 31 })).toBeNull();
    expect(volumeVariants({ ...workout, reps: 2.5 })).toBeNull();
    expect(volumeVariants({ ...workout, distanceM: 0 })).toBeNull();
    expect(volumeVariants({ ...workout, restS: -1 })).toBeNull();
    const w = { ...workout };
    volumeVariants(w);
    expect(w).toEqual(workout);
  });
});

describe("formatGroupAnnouncement", () => {
  const plans = groupPaces(workout, [r10(2400), r10(3000), r10(3600)])!;
  const base = { date: "2026-12-05", workout, plans };

  it("zawiera termin, zadanie, wszystkie grupy i plan B", () => {
    const text = formatGroupAnnouncement({
      ...base, time: "09:30", place: "Park Skaryszewski", warmup: "2 km truchtu", rainPlan: "bieżnia w hali",
    })!;
    expect(text).toContain("sobota 05.12.2026, godz. 09:30");
    expect(text).toContain("Miejsce: Park Skaryszewski");
    expect(text).toContain("Zadanie: 5 × 1 km");
    expect(text).toContain("przerwa 1:30");
    expect(text).toContain("Grupa A:");
    expect(text).toContain("Grupa C:");
    expect(text).toContain("Plan B na pogodę: bieżnia w hali");
  });

  it("pomija pola opcjonalne", () => {
    const text = formatGroupAnnouncement(base)!;
    expect(text).not.toContain("Miejsce");
    expect(text).not.toContain("Plan B");
    expect(text.split("\n")).toHaveLength(2 + plans.length);
  });

  it("dystans poniżej km w metrach; tempa nigdy „x:60”", () => {
    for (let t = 1800; t <= 4200; t += 11) {
      const p = groupPaces({ ...workout, distanceM: 400 }, [r10(t)])!;
      const text = formatGroupAnnouncement({ ...base, workout: { ...workout, distanceM: 400 }, plans: p })!;
      expect(text).toContain("5 × 400 m");
      expect(text).not.toMatch(/:60/);
    }
  });

  it("zła data, godzina lub brak grup → null", () => {
    expect(formatGroupAnnouncement({ ...base, date: "2026-02-30" })).toBeNull();
    expect(formatGroupAnnouncement({ ...base, date: "5.12.2026" })).toBeNull();
    expect(formatGroupAnnouncement({ ...base, time: "25:00" })).toBeNull();
    expect(formatGroupAnnouncement({ ...base, plans: [] })).toBeNull();
  });
});
