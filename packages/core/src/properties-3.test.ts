// Testy właściwościowe, część 3: sztafeta, bieżnia i nachylenie, grupy tempa, cele na /tempo, buty, woda, fueling.
// Bez fast-check: deterministyczny generator (mulberry32, stałe ziarno), 300 przypadków na właściwość.
// Nie dubluje properties.test.ts, properties-2.test.ts (upał, taper, Riegel, indeks formy) ani trail-properties.test.ts.

import { describe, expect, it } from "vitest";
import { addDays } from "./calendar";
import { carbsTarget, DEFAULT_FUEL_PRODUCTS, defaultAidStations, FUELING_DEFAULTS, fuelPlan } from "./fueling";
import { type ResultRow, PACE_GROUPS_MAX, PACE_GROUPS_MIN, splitIntoPaceGroups } from "./pace-groups";
import { RACE_TARGET_NEGATIVE_PERCENT, RACE_TARGETS, raceTargetPlan, TEMPO_HUB_DISTANCES, tempoHubRows } from "./race-targets";
import {
  decodeRelayState,
  encodeRelayState,
  isRelayIssue,
  RELAY_MAX_KM,
  RELAY_MAX_PACE_S,
  RELAY_MIN_KM,
  RELAY_MIN_PACE_S,
  type RelayLegInput,
  relayPlan,
} from "./relay";
import { activityDistanceByShoe, SHOE_DEFAULTS, type ShoeWear, shoeReplacementForecast, shoeSummary, shoeWear, summarizeShoes } from "./shoes";
import { parseDuration } from "./time";
import { flatEquivalentPace, slopePace, treadmillEquivalent, treadmillEquivalentFromPace } from "./treadmill";
import { addWater, WATER, waterProgress, waterRange, waterTarget } from "./water";

const CASES = 300;

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Uruchamia `body` CASES razy z kolejnymi losowaniami; przy błędzie podaje ziarno i numer przypadku. */
function forAll(seed: number, body: (rnd: () => number) => void, cases = CASES): void {
  const rnd = mulberry32(seed);
  for (let i = 0; i < cases; i++) {
    try {
      body(rnd);
    } catch (e) {
      throw new Error(`seed=${seed} case=${i}: ${e instanceof Error ? e.message : String(e)}`);
    }
  }
}

const float = (rnd: () => number, lo: number, hi: number) => lo + rnd() * (hi - lo);
const int = (rnd: () => number, lo: number, hi: number) => Math.floor(float(rnd, lo, hi + 1));
const EPS = 1e-6;
const clock = (min: number) => `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;

function randomLegs(rnd: () => number): RelayLegInput[] {
  const n = int(rnd, 1, 12);
  return Array.from({ length: n }, () => ({
    distanceKm: Math.round(float(rnd, RELAY_MIN_KM, 20) * 1000) / 1000,
    paceSPerKm: int(rnd, RELAY_MIN_PACE_S, RELAY_MAX_PACE_S),
  }));
}

function okPlan(legs: readonly RelayLegInput[], start?: string | null) {
  const p = relayPlan(legs, start);
  if (isRelayIssue(p)) throw new Error(`nieoczekiwany issue ${p.issue}`);
  return p;
}

describe("sztafeta: sumy i monotoniczność", () => {
  it("suma czasów zmian = czas zespołu, każda zmiana = round(km × tempo)", () => {
    forAll(301, (rnd) => {
      const legs = randomLegs(rnd);
      const p = okPlan(legs);
      expect(p.legs.reduce((s, l) => s + l.seconds, 0)).toBe(p.totalSeconds);
      for (const [i, l] of p.legs.entries()) {
        expect(l.seconds).toBe(Math.round(legs[i]!.distanceKm * legs[i]!.paceSPerKm));
        expect(l.index).toBe(i + 1);
      }
      expect(p.totalKm).toBeCloseTo(legs.reduce((s, l) => s + l.distanceKm, 0), 2);
      expect(p.avgPaceSPerKm).toBeCloseTo(p.totalSeconds / p.totalKm, 9);
    });
  });

  it("szybsze tempo na dowolnej zmianie nie wydłuża czasu zespołu; wolniejsze nie skraca", () => {
    forAll(302, (rnd) => {
      const legs = randomLegs(rnd);
      const k = int(rnd, 0, legs.length - 1);
      const faster = legs.map((l, i) => (i === k ? { ...l, paceSPerKm: Math.max(RELAY_MIN_PACE_S, l.paceSPerKm - int(rnd, 1, 60)) } : l));
      const slower = legs.map((l, i) => (i === k ? { ...l, paceSPerKm: Math.min(RELAY_MAX_PACE_S, l.paceSPerKm + int(rnd, 1, 60)) } : l));
      const base = okPlan(legs).totalSeconds;
      expect(okPlan(faster).totalSeconds).toBeLessThanOrEqual(base);
      expect(okPlan(slower).totalSeconds).toBeGreaterThanOrEqual(base);
    });
  });

  it("dłuższa zmiana (to samo tempo) nie skraca czasu zespołu", () => {
    forAll(303, (rnd) => {
      const legs = randomLegs(rnd);
      const k = int(rnd, 0, legs.length - 1);
      const longer = legs.map((l, i) => (i === k ? { ...l, distanceKm: Math.min(RELAY_MAX_KM, l.distanceKm + float(rnd, 0, 5)) } : l));
      expect(okPlan(longer).totalSeconds).toBeGreaterThanOrEqual(okPlan(legs).totalSeconds);
    });
  });

  it("kolejność zmian nie zmienia sumy czasu ani kilometrów", () => {
    forAll(304, (rnd) => {
      const legs = randomLegs(rnd);
      const shuffled = [...legs].sort(() => rnd() - 0.5);
      expect(okPlan(shuffled).totalSeconds).toBe(okPlan(legs).totalSeconds);
      expect(okPlan(shuffled).totalKm).toBeCloseTo(okPlan(legs).totalKm, 9);
    });
  });

  it("godziny przekazań: koniec zmiany i = początek i+1, a start + czas zespołu = koniec ostatniej (z dobą)", () => {
    forAll(305, (rnd) => {
      const legs = randomLegs(rnd);
      const startMin = int(rnd, 0, 1439);
      const p = okPlan(legs, clock(startMin));
      expect(p.legs[0]!.startClock).toBe(`${clock(startMin)}:00`);
      for (let i = 0; i + 1 < p.legs.length; i++) {
        expect(p.legs[i]!.endClock).toBe(p.legs[i + 1]!.startClock);
        expect(p.legs[i + 1]!.endDayOffset).toBeGreaterThanOrEqual(p.legs[i]!.endDayOffset);
      }
      const last = p.legs.at(-1)!;
      const [h, m, s] = last.endClock!.split(":").map(Number) as [number, number, number];
      expect(last.endDayOffset * 86400 + h * 3600 + m * 60 + s).toBe(startMin * 60 + p.totalSeconds);
    });
  });

  it("bez startu brak godzin, a plan liczbowo ten sam", () => {
    forAll(306, (rnd) => {
      const legs = randomLegs(rnd);
      const a = okPlan(legs);
      const b = okPlan(legs, "07:30");
      expect(a.legs.every((l) => l.startClock === null && l.endClock === null)).toBe(true);
      expect(b.totalSeconds).toBe(a.totalSeconds);
    });
  });

  it("stan w adresie: decode(encode(x)) odtwarza zmiany i start, a kodowanie jest idempotentne", () => {
    forAll(307, (rnd) => {
      const legs = randomLegs(rnd);
      const startTime = rnd() < 0.5 ? clock(int(rnd, 0, 1439)) : null;
      const raw = encodeRelayState({ startTime, legs });
      const back = decodeRelayState(raw);
      expect(back).not.toBeNull();
      expect(back!.startTime).toBe(startTime);
      expect(back!.legs).toEqual(legs);
      expect(encodeRelayState(back!)).toBe(raw);
    });
  });
});

describe("bieżnia i nachylenie: monotoniczność i odwracalność", () => {
  it("wyższe nachylenie bieżni (ta sama prędkość) nie pogarsza równoważnego tempa na płaskim", () => {
    forAll(311, (rnd) => {
      const v = float(rnd, 6, 25);
      const g1 = float(rnd, 0, 15);
      const g2 = float(rnd, g1, 15);
      expect(treadmillEquivalent(v, g2)!.flatSpeedKmh).toBeGreaterThanOrEqual(treadmillEquivalent(v, g1)!.flatSpeedKmh - 0.01);
      expect(treadmillEquivalent(v, g2)!.flatPaceSecPerKm).toBeLessThanOrEqual(treadmillEquivalent(v, g1)!.flatPaceSecPerKm);
    });
  });

  it("szybsza bieżnia (to samo nachylenie) daje szybsze (nie wolniejsze) tempo na płaskim", () => {
    forAll(312, (rnd) => {
      const g = float(rnd, 0, 15);
      const v1 = float(rnd, 6, 25);
      const v2 = float(rnd, v1, 25);
      expect(treadmillEquivalent(v2, g)!.flatPaceSecPerKm).toBeLessThanOrEqual(treadmillEquivalent(v1, g)!.flatPaceSecPerKm);
    });
  });

  it("0 % nachylenia: tempo na płaskim = tempo na bieżni, zysk 0; zysk nigdy ujemny", () => {
    forAll(313, (rnd) => {
      const v = float(rnd, 6, 25);
      const flat = treadmillEquivalent(v, 0)!;
      expect(flat.gainSecPerKm).toBe(0);
      expect(flat.flatPaceSecPerKm).toBe(flat.treadmillPaceSecPerKm);
      expect(treadmillEquivalent(v, float(rnd, 0, 15))!.gainSecPerKm).toBeGreaterThanOrEqual(0);
    });
  });

  it("min/km ↔ km/h: wejście tempem i prędkością daje ten sam wynik; całe tempo wraca bez zmiany", () => {
    forAll(314, (rnd) => {
      const pace = int(rnd, 144, 600); // 6–25 km/h
      const g = float(rnd, 0, 15);
      const fromPace = treadmillEquivalentFromPace(pace, g)!;
      expect(fromPace).toEqual(treadmillEquivalent(3600 / pace, g));
      expect(fromPace.treadmillPaceSecPerKm).toBe(pace);
      expect(fromPace.gainSecPerKm).toBe(pace - fromPace.flatPaceSecPerKm);
    });
  });

  it("poza zakresem zawsze null", () => {
    forAll(315, (rnd) => {
      expect(treadmillEquivalent(float(rnd, 0, 5.99), float(rnd, 0, 15))).toBeNull();
      expect(treadmillEquivalent(float(rnd, 25.01, 60), float(rnd, 0, 15))).toBeNull();
      expect(treadmillEquivalent(float(rnd, 6, 25), float(rnd, 15.01, 40))).toBeNull();
      expect(treadmillEquivalent(float(rnd, 6, 25), float(rnd, -10, -0.01))).toBeNull();
    });
  });

  it("slopePace: wyższe nachylenie w górę (0…30 %) nie przyspiesza tempa", () => {
    forAll(316, (rnd) => {
      const flat = int(rnd, 120, 900);
      const g1 = float(rnd, 0, 30);
      const g2 = float(rnd, g1, 30);
      expect(slopePace(flat, g2)!.paceSecPerKm).toBeGreaterThanOrEqual(slopePace(flat, g1)!.paceSecPerKm);
    });
  });

  it("slopePace: wolniejsze tempo po płaskim → wolniejsze na nachyleniu; 0 % = bez zmiany", () => {
    forAll(317, (rnd) => {
      const g = float(rnd, -30, 30);
      const f1 = int(rnd, 120, 900);
      const f2 = int(rnd, f1, 900);
      expect(slopePace(f2, g)!.paceSecPerKm).toBeGreaterThanOrEqual(slopePace(f1, g)!.paceSecPerKm);
      const zero = slopePace(f1, 0)!;
      expect(zero.paceSecPerKm).toBe(f1);
      expect(zero.deltaSecPerKm).toBe(0);
    });
  });

  it("slopePace → flatEquivalentPace wraca do tempa wyjściowego z dokładnością zaokrągleń", () => {
    let checked = 0;
    forAll(318, (rnd) => {
      const flat = int(rnd, 120, 900);
      const g = float(rnd, -30, 30);
      const s = slopePace(flat, g);
      if (!s) return;
      const back = flatEquivalentPace(s.paceSecPerKm, g);
      if (!back) return;
      const factor = s.paceSecPerKm / flat;
      // ±0,5 s z zaokrąglenia na nachyleniu (dzielone przez czynnik) + ±0,5 s ze zwrotnego zaokrąglenia
      expect(Math.abs(back.flatPaceSecPerKm - flat)).toBeLessThanOrEqual(0.5 / Math.min(1, factor) + 0.5 + 1e-9);
      checked++;
    });
    expect(checked).toBeGreaterThan(CASES / 2);
  });

  it("flatEquivalentPace → slopePace wraca do tempa na nachyleniu z dokładnością zaokrągleń", () => {
    forAll(319, (rnd) => {
      const slope = int(rnd, 120, 2400);
      const g = float(rnd, -30, 30);
      const f = flatEquivalentPace(slope, g);
      if (!f) return;
      const s = slopePace(f.flatPaceSecPerKm, g);
      if (!s) return;
      const factor = slope / f.flatPaceSecPerKm;
      expect(Math.abs(s.paceSecPerKm - slope)).toBeLessThanOrEqual(0.5 * Math.max(1, factor) + 0.5 + 1e-9);
    });
  });

  it("bieżnia i nachylenie to ten sam model: tempo bieżni ≈ slopePace(tempo na płaskim)", () => {
    forAll(320, (rnd) => {
      const pace = int(rnd, 144, 600);
      const g = float(rnd, 0, 15);
      const tm = treadmillEquivalentFromPace(pace, g)!;
      const sp = slopePace(tm.flatPaceSecPerKm, g);
      if (!sp) return;
      expect(Math.abs(sp.paceSecPerKm - pace)).toBeLessThanOrEqual(0.5 * (pace / tm.flatPaceSecPerKm) + 1.5);
    });
  });
});

function randomRows(rnd: () => number): ResultRow[] {
  const n = int(rnd, 1, 60);
  return Array.from({ length: n }, (_, i) => ({ line: i + 1, name: null, seconds: int(rnd, 600, 3600) }));
}

describe("grupy tempa: podział", () => {
  it("podział równoliczny: wszyscy zachowani, liczebności różnią się o ≤ 1, od najszybszej", () => {
    forAll(331, (rnd) => {
      const rows = randomRows(rnd);
      const out = splitIntoPaceGroups(rows, { groups: int(rnd, PACE_GROUPS_MIN, PACE_GROUPS_MAX) })!;
      expect(out.reduce((s, g) => s + g.members.length, 0)).toBe(rows.length);
      const sizes = out.map((g) => g.members.length);
      expect(Math.max(...sizes) - Math.min(...sizes)).toBeLessThanOrEqual(1);
      for (let i = 0; i + 1 < out.length; i++) {
        expect(out[i]!.slowestS).toBeLessThanOrEqual(out[i + 1]!.fastestS);
        expect(sizes[i]!).toBeGreaterThanOrEqual(sizes[i + 1]!);
      }
      expect(out.map((g) => g.label)).toEqual([...out.map((g) => g.label)].sort());
    });
  });

  it("w grupie: najszybszy ≤ mediana ≤ najwolniejszy, członkowie posortowani; multizbiór czasów zachowany", () => {
    forAll(332, (rnd) => {
      const rows = randomRows(rnd);
      const out = splitIntoPaceGroups(rows, { groups: int(rnd, 2, 5) })!;
      for (const g of out) {
        expect(g.fastestS).toBeLessThanOrEqual(g.medianS);
        expect(g.medianS).toBeLessThanOrEqual(g.slowestS);
        const t = g.members.map((m) => m.seconds);
        expect(t).toEqual([...t].sort((a, b) => a - b));
      }
      const all = out.flatMap((g) => g.members.map((m) => m.seconds)).sort((a, b) => a - b);
      expect(all).toEqual(rows.map((r) => r.seconds).sort((a, b) => a - b));
    });
  });

  it("tempo grupy nie maleje od grupy A i = mediana ÷ dystans", () => {
    forAll(333, (rnd) => {
      const km = float(rnd, 1, 10);
      const out = splitIntoPaceGroups(randomRows(rnd), { groups: int(rnd, 2, 5), distanceKm: km })!;
      for (const [i, g] of out.entries()) {
        expect(g.paceSPerKm).toBeCloseTo(g.medianS / km, 9);
        if (i > 0) expect(g.paceSPerKm!).toBeGreaterThanOrEqual(out[i - 1]!.paceSPerKm! - EPS);
      }
    });
  });

  it("progi: wynik ≤ progu trafia do szybszej grupy, nikt nie ginie", () => {
    forAll(334, (rnd) => {
      const rows = randomRows(rnd);
      const groups = int(rnd, 2, 5);
      const th = Array.from({ length: groups - 1 }, () => int(rnd, 700, 3500)).sort((a, b) => a - b);
      if (th.some((x, i) => i > 0 && x <= th[i - 1]!)) return; // progi muszą rosnąć ściśle
      const out = splitIntoPaceGroups(rows, { groups, mode: { kind: "thresholds", thresholdsS: th } })!;
      expect(out.reduce((s, g) => s + g.members.length, 0)).toBe(rows.length);
      const bucket = (s: number) => {
        const idx = th.findIndex((x) => s <= x);
        return idx === -1 ? groups - 1 : idx;
      };
      for (const g of out) {
        const b = bucket(g.members[0]!.seconds);
        for (const m of g.members) expect(bucket(m.seconds)).toBe(b);
      }
      for (let i = 0; i + 1 < out.length; i++) expect(bucket(out[i]!.members[0]!.seconds)).toBeLessThan(bucket(out[i + 1]!.members[0]!.seconds));
    });
  });

  it("liczba grup spoza 2–5 albo pusta lista → null", () => {
    forAll(335, (rnd) => {
      const rows = randomRows(rnd);
      expect(splitIntoPaceGroups(rows, { groups: int(rnd, -3, 1) })).toBeNull();
      expect(splitIntoPaceGroups(rows, { groups: int(rnd, 6, 12) })).toBeNull();
      expect(splitIntoPaceGroups([], { groups: 3 })).toBeNull();
    });
  });

  it("kolejność wejścia nie zmienia podziału (po czasie)", () => {
    forAll(336, (rnd) => {
      const rows = randomRows(rnd);
      const g = int(rnd, 2, 5);
      const a = splitIntoPaceGroups(rows, { groups: g })!;
      const b = splitIntoPaceGroups([...rows].reverse(), { groups: g })!;
      expect(b.map((x) => x.members.map((m) => m.seconds))).toEqual(a.map((x) => x.members.map((m) => m.seconds)));
    });
  });
});

describe("cele /tempo: tabele międzyczasów", () => {
  it("dla każdego celu: meta = czas docelowy, międzyczasy rosnące, negative split ≥ równe do mety", () => {
    expect(RACE_TARGET_NEGATIVE_PERCENT).toBeGreaterThan(0);
    for (const target of RACE_TARGETS) {
      const plan = raceTargetPlan(target);
      for (const rows of [plan.even, plan.negative]) {
        expect(rows.at(-1)!.isFinish).toBe(true);
        expect(rows.at(-1)!.distanceKm).toBeCloseTo(target.distanceKm, 9);
        expect(rows.at(-1)!.elapsedSeconds).toBeCloseTo(target.targetSeconds, 6);
        for (let i = 1; i < rows.length; i++) expect(rows[i]!.elapsedSeconds).toBeGreaterThan(rows[i - 1]!.elapsedSeconds);
      }
      expect(plan.negative).toHaveLength(plan.even.length);
      for (const [i, n] of plan.negative.entries()) expect(n.elapsedSeconds).toBeGreaterThanOrEqual(plan.even[i]!.elapsedSeconds - EPS);
      expect(plan.averagePaceSeconds).toBeCloseTo(target.targetSeconds / target.distanceKm, 9);
    }
  });

  it("etykieta celu parsuje się z powrotem do czasu docelowego (round-trip)", () => {
    for (const t of RACE_TARGETS) expect(parseDuration(t.label)).toBe(t.targetSeconds);
  });

  it("wiersze huba: czas rośnie o krok, prędkość maleje, prędkość × tempo ≈ 3600, slug tylko dla istniejących celów", () => {
    for (const def of TEMPO_HUB_DISTANCES) {
      const rows = tempoHubRows(def);
      expect(rows.length).toBe(Math.floor((def.toSeconds - def.fromSeconds) / def.stepSeconds) + 1);
      for (const [i, r] of rows.entries()) {
        expect(parseDuration(r.time)).toBe(r.targetSeconds);
        if (i > 0) expect(r.targetSeconds).toBe(rows[i - 1]!.targetSeconds + def.stepSeconds);
        expect(Math.abs(r.speedKmh - 3600 / (r.targetSeconds / def.distanceKm))).toBeLessThanOrEqual(0.05 + EPS);
        if (r.slug !== null) expect(RACE_TARGETS.find((t) => t.slug === r.slug)!.targetSeconds).toBe(r.targetSeconds);
      }
      const speeds = rows.map((r) => r.speedKmh);
      expect(speeds).toEqual([...speeds].sort((a, b) => b - a));
    }
  });
});

describe("buty: zużycie i prognoza", () => {
  it("stan zużycia monotoniczny w przebiegu: ok → soon → replace; wycofany zawsze retired", () => {
    const rank: Record<ShoeWear, number> = { ok: 0, soon: 1, replace: 2, retired: 3 };
    forAll(341, (rnd) => {
      const limit = int(rnd, 200, 1000) * 1000;
      const d1 = float(rnd, 0, 1.5 * limit);
      const d2 = float(rnd, d1, 1.5 * limit);
      expect(rank[shoeWear(d2, limit)]).toBeGreaterThanOrEqual(rank[shoeWear(d1, limit)]);
      expect(shoeWear(d1, limit, "retired")).toBe("retired");
      expect(shoeWear(limit, limit)).toBe("replace");
      expect(shoeWear(0, limit)).toBe("ok");
    });
  });

  it("limit ≤ 0 oznacza domyślny limit", () => {
    forAll(342, (rnd) => {
      const d = float(rnd, 0, 900_000);
      expect(shoeWear(d, 0)).toBe(shoeWear(d, SHOE_DEFAULTS.limitKm * 1000));
      expect(shoeWear(d, -int(rnd, 1, 1000))).toBe(shoeWear(d, SHOE_DEFAULTS.limitKm * 1000));
    });
  });

  it("shoeSummary: przebieg = początkowy + aktywności; progress × limit = przebieg; więcej km → mniej pozostało", () => {
    forAll(343, (rnd) => {
      const initial = float(rnd, 0, 300_000);
      const limit = int(rnd, 300, 900) * 1000;
      const act = float(rnd, 0, 400_000);
      const shoe = { id: "x", initial_distance_m: initial, limit_distance_m: limit, status: "active" as const };
      const s = shoeSummary(shoe, act);
      expect(s.distanceM).toBeCloseTo(initial + act, 6);
      expect(s.remainingM).toBeCloseTo(Math.max(0, limit - s.distanceM), 6);
      expect(s.progress * limit).toBeCloseTo(s.distanceM, 4);
      const more = shoeSummary(shoe, act + float(rnd, 0, 50_000));
      expect(more.distanceM).toBeGreaterThanOrEqual(s.distanceM);
      expect(more.remainingM).toBeLessThanOrEqual(s.remainingM);
    });
  });

  it("sumy per but: suma po butach = suma dodatnich dystansów przypisanych aktywności; kolejność bez znaczenia", () => {
    forAll(344, (rnd) => {
      const ids = ["a", "b", "c"];
      const acts = Array.from({ length: int(rnd, 0, 40) }, () => ({
        shoe_id: rnd() < 0.2 ? null : ids[int(rnd, 0, 2)]!,
        distance_m: rnd() < 0.15 ? null : Math.round(float(rnd, -1000, 30_000)),
      }));
      const totals = activityDistanceByShoe(acts);
      const expected = acts.reduce((s, a) => s + (a.shoe_id && a.distance_m && a.distance_m > 0 ? a.distance_m : 0), 0);
      expect([...totals.values()].reduce((s, v) => s + v, 0)).toBe(expected);
      const shoes = ids.map((id) => ({ id, initial_distance_m: 0, limit_distance_m: 650_000, status: "active" as const }));
      expect(summarizeShoes(shoes, acts).reduce((s, x) => s + x.summary.activityDistanceM, 0)).toBe(expected);
      expect(activityDistanceByShoe([...acts].reverse())).toEqual(totals);
    });
  });

  it("prognoza wymiany: więcej km tygodniowo lub większy przebieg → nie później; data ≥ dziś; reached ⇔ przebieg ≥ limit", () => {
    const today = "2026-03-15";
    forAll(345, (rnd) => {
      const cur = float(rnd, 0, 800);
      const w1 = float(rnd, 1, 100);
      const w2 = float(rnd, w1, 150);
      const a = shoeReplacementForecast({ currentKm: cur, weeklyKm: w1, today })!;
      const b = shoeReplacementForecast({ currentKm: cur, weeklyKm: w2, today })!;
      expect(b.weeks).toBeLessThanOrEqual(a.weeks + EPS);
      expect(b.date <= a.date).toBe(true);
      const c = shoeReplacementForecast({ currentKm: cur + float(rnd, 0, 200), weeklyKm: w1, today })!;
      expect(c.weeks).toBeLessThanOrEqual(a.weeks + EPS);
      expect(a.date >= today).toBe(true);
      expect(a.reached).toBe(cur >= SHOE_DEFAULTS.limitKm);
      expect(a.remainingKm).toBeCloseTo(Math.max(0, SHOE_DEFAULTS.limitKm - cur), 9);
      expect(a.date).toBe(addDays(today, Math.ceil(a.weeks * 7 - 1e-9)));
    });
  });
});

describe("woda: cel i licznik", () => {
  it("cel dzienny: wielokrotność 50 ml, nie maleje z masą ciała ani z ml/kg", () => {
    forAll(351, (rnd) => {
      const w1 = float(rnd, 30, 150);
      const w2 = float(rnd, w1, 150);
      const m1 = float(rnd, 20, 50);
      const m2 = float(rnd, m1, 50);
      expect(waterTarget(w1) % WATER.stepMl).toBe(0);
      expect(waterTarget(w2)).toBeGreaterThanOrEqual(waterTarget(w1));
      expect(waterTarget(w1, m2)).toBeGreaterThanOrEqual(waterTarget(w1, m1));
    });
  });

  it("brak wagi albo waga ≤ 0 → cel 0; ml/kg poza 20–50 jest przycinane do granic", () => {
    forAll(352, (rnd) => {
      expect(waterTarget(null)).toBe(0);
      expect(waterTarget(-float(rnd, 0, 100))).toBe(0);
      const w = float(rnd, 30, 150);
      expect(waterTarget(w, float(rnd, 50, 500))).toBe(waterTarget(w, 50));
      expect(waterTarget(w, float(rnd, -50, 20))).toBe(waterTarget(w, 20));
    });
  });

  it("zakres 30–35 ml/kg: min ≤ max, wielokrotności 50, cel domyślny (33 ml/kg) mieści się w zakresie", () => {
    forAll(353, (rnd) => {
      const w = float(rnd, 30, 150);
      const r = waterRange(w);
      expect(r.min).toBeLessThanOrEqual(r.max);
      expect(r.min % 50).toBe(0);
      expect(r.max % 50).toBe(0);
      expect(waterTarget(w)).toBeGreaterThanOrEqual(r.min);
      expect(waterTarget(w)).toBeLessThanOrEqual(r.max);
    });
  });

  it("addWater: zawsze w [0, max], przycinanie idempotentne, +x −x wraca gdy nie przycięto", () => {
    forAll(354, (rnd) => {
      const cur = Math.round(float(rnd, 0, WATER.maxDayMl));
      const delta = Math.round(float(rnd, -3000, 3000));
      const next = addWater(cur, delta);
      expect(next).toBeGreaterThanOrEqual(0);
      expect(next).toBeLessThanOrEqual(WATER.maxDayMl);
      expect(addWater(next, 0)).toBe(next);
      if (cur + delta >= 0 && cur + delta <= WATER.maxDayMl) expect(addWater(next, -delta)).toBe(cur);
      expect(addWater(WATER.maxDayMl, Math.round(float(rnd, 0, 1e6)))).toBe(WATER.maxDayMl);
    });
  });

  it("waterProgress: szklanki to podłoga ml/250, ratio i reached monotoniczne w ml", () => {
    forAll(355, (rnd) => {
      const target = int(rnd, 500, 5000);
      const a = float(rnd, 0, 8000);
      const b = float(rnd, a, 8000);
      const pa = waterProgress(a, target);
      const pb = waterProgress(b, target);
      expect(pa.glasses * WATER.glassMl).toBeLessThanOrEqual(a);
      expect((pa.glasses + 1) * WATER.glassMl).toBeGreaterThan(a);
      expect(pb.ratio).toBeGreaterThanOrEqual(pa.ratio);
      expect(pb.remaining).toBeLessThanOrEqual(pa.remaining);
      expect(pa.reached).toBe(a >= target);
      expect(pa.remaining + Math.min(a, target)).toBeCloseTo(target, 6);
      if (pa.reached) expect(pb.reached).toBe(true);
    });
  });
});

describe("fueling: klasy, punkty odżywcze i plan", () => {
  it("klasa wysiłku monotoniczna w czasie: none ≤ mid ≤ long; propozycja w zakresie i wielokrotność 5", () => {
    const rank = { none: 0, mid: 1, long: 2 } as const;
    forAll(361, (rnd) => {
      const s1 = float(rnd, 0, 20_000);
      const s2 = float(rnd, s1, 20_000);
      const a = carbsTarget(s1);
      const b = carbsTarget(s2);
      expect(rank[b.cls]).toBeGreaterThanOrEqual(rank[a.cls]);
      if (b.range) {
        expect(b.suggestedG % 5).toBe(0);
        expect(b.suggestedG).toBeGreaterThanOrEqual(b.range.min);
        expect(b.suggestedG).toBeLessThanOrEqual(b.range.max);
      } else {
        expect(b.suggestedG).toBe(0);
      }
      if (a.range && b.range) expect(b.range.max).toBeGreaterThanOrEqual(a.range.max);
    });
  });

  it("punkty odżywcze: co `every` km, przed metą (z 1 km zapasu); dłuższy bieg ma ich nie mniej", () => {
    forAll(362, (rnd) => {
      const d = float(rnd, 1, 100);
      const every = int(rnd, 2, 10);
      const aid = defaultAidStations(d, every);
      for (const [i, km] of aid.entries()) {
        expect(km).toBe((i + 1) * every);
        expect(km).toBeLessThan(d - 1);
      }
      expect(defaultAidStations(d + float(rnd, 0, 50), every).length).toBeGreaterThanOrEqual(aid.length);
    });
  });

  it("plan: węglowodany łącznie = suma porcji, minuty rosnące w oknie startu i mety, kofeina łącznie = przed + w trakcie", () => {
    forAll(363, (rnd) => {
      const expectedS = int(rnd, 70 * 60, 10 * 3600);
      const distanceKm = float(rnd, 10, 100);
      const caffeine = rnd() < 0.5;
      const plan = fuelPlan({
        expectedS,
        distanceKm,
        products: DEFAULT_FUEL_PRODUCTS,
        weightKg: float(rnd, 45, 100),
        caffeine,
        caffeineBeforeMg: rnd() < 0.5 ? int(rnd, 0, 150) : 0,
      });
      expect(plan.totalCarbsG).toBe(plan.intakes.reduce((s, x) => s + x.carbsG, 0));
      expect(plan.plannedPerHourG).toBeCloseTo(plan.totalCarbsG / (expectedS / 3600), 9);
      expect(plan.caffeine.totalMg).toBe(plan.caffeine.beforeMg + plan.caffeine.duringMg);
      expect(plan.caffeine.duringMg).toBe(plan.intakes.reduce((s, x) => s + x.caffeineMg, 0));
      const durationMin = expectedS / 60;
      // km zaokrąglane do 0,1 i przesuwane o 0,1 km do punktu odżywczego → tolerancja 0,15 km w minutach
      const tolMin = 0.15 * (durationMin / distanceKm) + 1e-9;
      let prev = -Infinity;
      for (const x of plan.intakes) {
        expect(x.minute).toBeGreaterThanOrEqual(FUELING_DEFAULTS.firstAtMin - tolMin);
        expect(x.minute).toBeLessThanOrEqual(Math.max(FUELING_DEFAULTS.firstAtMin, durationMin - FUELING_DEFAULTS.lastBeforeFinishMin) + tolMin);
        expect(x.minute).toBeGreaterThanOrEqual(prev - tolMin);
        prev = x.minute;
        expect(x.km).toBeGreaterThanOrEqual(0);
        expect(x.km).toBeLessThanOrEqual(distanceKm + 0.1);
      }
      if (!caffeine) expect(plan.caffeine.duringMg).toBe(0);
    });
  });

  it("wyższy cel g/h nie zmniejsza sumy węglowodanów (ten sam bieg i produkty)", () => {
    forAll(364, (rnd) => {
      const base = {
        expectedS: int(rnd, 70 * 60, 6 * 3600),
        distanceKm: float(rnd, 10, 60),
        products: DEFAULT_FUEL_PRODUCTS.filter((p) => p.kind === "gel"),
      };
      const g1 = int(rnd, 30, 90);
      const g2 = int(rnd, g1, 120);
      expect(fuelPlan({ ...base, carbsPerHourG: g2 }).totalCarbsG).toBeGreaterThanOrEqual(fuelPlan({ ...base, carbsPerHourG: g1 }).totalCarbsG);
    });
  });

  it("krótki bieg (< 60 min) nie dostaje porcji; bez produktów plan jest pusty z ostrzeżeniem", () => {
    forAll(365, (rnd) => {
      const short = fuelPlan({ expectedS: int(rnd, 600, 59 * 60), distanceKm: float(rnd, 3, 12), products: DEFAULT_FUEL_PRODUCTS });
      expect(short.intakes).toEqual([]);
      expect(short.cls).toBe("none");
      const none = fuelPlan({ expectedS: int(rnd, 70 * 60, 5 * 3600), distanceKm: float(rnd, 10, 50), products: [] });
      expect(none.intakes).toEqual([]);
      expect(none.warnings).toContain("noProducts");
    });
  });
});
