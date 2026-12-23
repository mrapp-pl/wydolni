import { describe, expect, it } from "vitest";
import type { Split } from "./activity-analysis";
import { calibratePredictions } from "./predict";
import { pacingPlan } from "./race-plan";
import { raceFacts, raceReview } from "./race-review";

/** Splity km po km z listy temp (s/km); opcjonalnie ostatni niepełny. */
function splitsFrom(paces: number[], lastKm = 1): Split[] {
  return paces.map((p, i) => {
    const km = i === paces.length - 1 ? lastKm : 1;
    return { index: i + 1, distanceM: km * 1000, durationS: p * km, paceSPerKm: p, avgHr: null, elevationDeltaM: null, partial: km < 1 };
  });
}
const flat = (n: number, pace: number) => Array.from({ length: n }, () => pace);
const plan10 = (targetS = 3000) => pacingPlan({ distanceKm: 10, targetS })!;

describe("raceFacts — start bez czasu docelowego", () => {
  it("te same połówki i załamanie co w raporcie z planem, bez zdań o planie", () => {
    const splits = splitsFrom([...flat(7, 300), 330, 340, 350]);
    const facts = raceFacts({ splits, distanceKm: 10 })!;
    const review = raceReview({ splits, plan: plan10() })!;
    expect(facts.halves).toEqual(review.halves);
    expect(facts.breakpointKm).toBe(8);
    expect(facts.actualS).toBe(3120);
    expect(facts.summary).toEqual(review.summary.slice(0, 2));
    expect(facts.summary.join(" ")).not.toContain("plan");
  });

  it("null: Strava, brak splitów, zły czas splitu, dystans inny o ponad 3%", () => {
    const splits = splitsFrom(flat(10, 300));
    expect(raceFacts({ splits, distanceKm: 10, source: "strava" })).toBeNull();
    expect(raceFacts({ splits: [], distanceKm: 10 })).toBeNull();
    expect(raceFacts({ splits: [{ ...splits[0]!, durationS: 0 }], distanceKm: 1 })).toBeNull();
    expect(raceFacts({ splits, distanceKm: 10.5 })).toBeNull();
    expect(raceFacts({ splits, distanceKm: 0 })).toBeNull();
  });
});

describe("raceReview", () => {
  it("równe tempo = równe połówki, bez załamania, meta zgodnie z planem", () => {
    const r = raceReview({ splits: splitsFrom(flat(10, 300)), plan: plan10() })!;
    expect(r.halves.kind).toBe("even");
    expect(r.halves.diffS).toBeCloseTo(0, 6);
    expect(r.breakpointKm).toBeNull();
    expect(r.checkpoints.map((c) => c.km)).toEqual([5, 10]);
    expect(r.checkpoints.every((c) => Math.abs(c.deviationS) < 1e-6)).toBe(true);
    expect(r.summary.length).toBeGreaterThanOrEqual(2);
    expect(r.summary.length).toBeLessThanOrEqual(3);
  });

  it("split pozytywny: druga połowa wolniejsza, odchylenie rośnie", () => {
    const r = raceReview({ splits: splitsFrom([...flat(5, 285), ...flat(5, 315)]), plan: plan10() })!;
    expect(r.halves.kind).toBe("positive");
    expect(r.halves.diffS).toBeCloseTo(150, 6);
    expect(r.checkpoints[0]!.deviationS).toBeCloseTo(-75, 6);
    expect(r.checkpoints[1]!.deviationS).toBeCloseTo(0, 6);
  });

  it("split negatywny", () => {
    const r = raceReview({ splits: splitsFrom([...flat(5, 315), ...flat(5, 285)]), plan: plan10() })!;
    expect(r.halves.kind).toBe("negative");
    expect(r.halves.diffS).toBeLessThan(0);
    expect(r.summary[0]).toContain("negatywny split");
  });

  it("załamanie: pierwszy km >8% wolniejszy od mediany i tak do mety", () => {
    const r = raceReview({ splits: splitsFrom([...flat(7, 300), 330, 340, 350]), plan: plan10() })!;
    expect(r.breakpointKm).toBe(8);
    expect(r.summary.join(" ")).toContain("8. km");
  });

  it("jeden wolny km w środku ani samotny ostatni km to nie załamanie", () => {
    expect(raceReview({ splits: splitsFrom([...flat(4, 300), 340, ...flat(5, 300)]), plan: plan10() })!.breakpointKm).toBeNull();
    expect(raceReview({ splits: splitsFrom([...flat(9, 300), 340]), plan: plan10() })!.breakpointKm).toBeNull();
  });

  it("brak profilu: plan bez korekty; z profilem plan jest wolniejszy o koszt terenu", () => {
    const plain = raceReview({ splits: splitsFrom(flat(10, 300)), plan: plan10() })!;
    const hilly = raceReview({
      splits: splitsFrom(flat(10, 300)),
      plan: plan10(),
      profile: { elevationGainM: 200, elevationLossM: 200 },
    })!;
    const meta = (r: typeof plain) => r.checkpoints.at(-1)!;
    expect(meta(plain).deviationS).toBeCloseTo(0, 6);
    expect(meta(hilly).plannedS).toBeGreaterThan(meta(plain).plannedS);
    expect(meta(hilly).deviationS).toBeLessThan(0);
  });

  it("niepełny ostatni split (21,1 km) liczy dystans i meta jest na końcu", () => {
    const plan = pacingPlan({ distanceKm: 21.0975, targetS: 6300 })!;
    const paces = flat(22, 6300 / 21.0975);
    const r = raceReview({ splits: splitsFrom(paces, 0.0975), plan })!;
    expect(r.checkpoints.map((c) => c.km)).toEqual([5, 10, 15, 20, 21.1]);
    expect(Math.abs(r.checkpoints.at(-1)!.deviationS)).toBeLessThan(1);
  });

  it("wejście do kalibracji działa z calibratePredictions", () => {
    const r = raceReview({ splits: splitsFrom(flat(10, 310)), plan: plan10() })!;
    expect(r.calibrationEntry.actualSeconds).toBeCloseTo(3100, 6);
    expect(calibratePredictions([r.calibrationEntry])!.factor).toBeCloseTo(3100 / 3000, 6);
  });

  it("aktywność ze Stravy, pusta, z innym dystansem lub zepsutymi splitami → null", () => {
    const s = splitsFrom(flat(10, 300));
    expect(raceReview({ splits: s, plan: plan10(), source: "strava" })).toBeNull();
    expect(raceReview({ splits: [], plan: plan10() })).toBeNull();
    expect(raceReview({ splits: splitsFrom(flat(5, 300)), plan: plan10() })).toBeNull();
    expect(raceReview({ splits: [{ ...s[0]!, durationS: 0 }], plan: plan10() })).toBeNull();
    expect(raceReview({ splits: s, plan: plan10(), source: "garmin" })).not.toBeNull();
  });
});
