// Testy właściwościowe (property-based) dla czasu, tempa, prognoz, jednostek, międzyczasów i stref.
// Bez zależności od fast-check: deterministyczny generator mulberry32 z ustalonym ziarnem,
// więc każdy przebieg jest powtarzalny, a padający przypadek można odtworzyć po ziarnie i numerze.
import { describe, expect, it } from "vitest";
import {
  convertDistance,
  evenSplits,
  fromKm,
  KM_PER_MILE,
  MAX_NEGATIVE_SPLIT_PERCENT,
  negativeSplits,
  paceFromSpeedKmh,
  paceInUnit,
  paceToPerKm,
  parseClock,
  solvePaceTimeDistance,
  speedKmh,
  toKm,
} from "./calculators";
import { predictFromFormula, riegel } from "./predict";
import { formatDuration, formatPace, paceFrom, parseDuration } from "./time";
import { hrZonesFromHrmax, karvonenZones } from "./zones";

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
const toSec = (s: string) => s.split(":").reduce((t, p) => t * 60 + Number(p), 0);

describe("czas i tempo: formatowanie", () => {
  it("formatDuration nigdy nie daje „:60” ani minut/sekund poza zakresem", () => {
    forAll(1, (rnd) => {
      // gęsto przy granicach (x.5, x.999), żeby złapać zaokrąglenie do 60
      const base = int(rnd, 0, 400_000);
      const sec = rnd() < 0.5 ? base + float(rnd, 0, 0.999999) : base + 0.5 - 1e-9 * int(rnd, 0, 3);
      const text = formatDuration(sec);
      expect(text).not.toMatch(/:60/);
      expect(text).toMatch(/^(\d+:[0-5]\d:[0-5]\d|\d+:[0-5]\d)$/);
    });
  });

  it("formatPace nigdy nie daje „:60”", () => {
    forAll(2, (rnd) => {
      const text = formatPace(float(rnd, 90, 1200));
      expect(text).not.toMatch(/:60/);
      expect(text).toMatch(/^\d+:[0-5]\d$/);
    });
    expect(formatPace(299.6)).toBe("5:00");
    expect(formatPace(239.5)).toBe("4:00");
  });

  it("formatDuration jest niemalejące względem czasu", () => {
    forAll(3, (rnd) => {
      const a = float(rnd, 0, 50_000);
      const b = a + float(rnd, 0, 5000);
      expect(toSec(formatDuration(b))).toBeGreaterThanOrEqual(toSec(formatDuration(a)));
    });
  });
});

describe("czas i tempo: round-trip parse/format", () => {
  it("parseClock(formatDuration(n)) === n dla całkowitych sekund", () => {
    forAll(4, (rnd) => {
      const n = int(rnd, 1, 360_000);
      expect(parseClock(formatDuration(n))).toBe(n);
    });
  });

  it("parseDuration(formatDuration(n)) === n dla całkowitych sekund", () => {
    forAll(5, (rnd) => {
      const n = int(rnd, 0, 360_000);
      expect(parseDuration(formatDuration(n))).toBe(n);
    });
  });

  it("parseClock(formatPace(p)) === p dla całkowitego tempa", () => {
    forAll(6, (rnd) => {
      const p = int(rnd, 60, 1500);
      expect(parseClock(formatPace(p))).toBe(p);
    });
  });

  it("format(parse(format(x))) jest idempotentne dla dowolnego czasu", () => {
    forAll(7, (rnd) => {
      const once = formatDuration(float(rnd, 1, 200_000));
      const parsed = parseClock(once);
      expect(parsed).not.toBeNull();
      expect(formatDuration(parsed as number)).toBe(once);
    });
  });

  it("parseClock odrzuca minuty i sekundy ≥ 60 po dwukropku", () => {
    forAll(8, (rnd) => {
      const bad = int(rnd, 60, 99);
      expect(parseClock(`${int(rnd, 0, 5)}:${bad}`)).toBeNull();
      expect(parseClock(`${int(rnd, 0, 5)}:${bad}:${String(int(rnd, 0, 59)).padStart(2, "0")}`)).toBeNull();
    });
  });
});

describe("jednostki: km ↔ mile, tempo ↔ prędkość", () => {
  it("toKm/fromKm są wzajemnie odwrotne", () => {
    forAll(9, (rnd) => {
      const v = float(rnd, 0.01, 500);
      expect(fromKm(toKm(v, "mi"), "mi")).toBeCloseTo(v, 9);
      expect(toKm(fromKm(v, "mi"), "mi")).toBeCloseTo(v, 9);
      expect(toKm(v, "km")).toBe(v);
    });
  });

  it("convertDistance dwukrotnie wraca do wartości wyjściowej", () => {
    forAll(10, (rnd) => {
      const v = float(rnd, 0.01, 500);
      const mi = convertDistance(v, "km") as number;
      expect(convertDistance(mi, "mi")).toBeCloseTo(v, 9);
      expect(mi).toBeCloseTo(v / KM_PER_MILE, 9);
    });
  });

  it("paceInUnit/paceToPerKm są odwrotne, a mila jest wolniejsza niż km", () => {
    forAll(11, (rnd) => {
      const p = float(rnd, 90, 1200);
      expect(paceToPerKm(paceInUnit(p, "mi"), "mi")).toBeCloseTo(p, 9);
      expect(paceInUnit(p, "mi")).toBeGreaterThan(p);
      expect(paceInUnit(p, "km")).toBe(p);
    });
  });

  it("speedKmh i paceFromSpeedKmh są odwrotne; szybsze tempo = większa prędkość", () => {
    forAll(12, (rnd) => {
      const p = float(rnd, 90, 1200);
      const kmh = speedKmh(p) as number;
      expect(paceFromSpeedKmh(kmh)).toBeCloseTo(p, 9);
      expect(speedKmh(p - float(rnd, 0.1, 30)) as number).toBeGreaterThan(kmh);
    });
  });

  it("solvePaceTimeDistance: wynik jednej trójki zgadza się z pozostałymi dwoma", () => {
    forAll(13, (rnd) => {
      const d = float(rnd, 0.4, 100);
      const p = float(rnd, 120, 900);
      const time = solvePaceTimeDistance({ solveFor: "time", distanceKm: d, paceSecPerKm: p });
      expect(time).not.toBeNull();
      const t = (time as { timeSeconds: number }).timeSeconds;
      const pace = solvePaceTimeDistance({ solveFor: "pace", distanceKm: d, timeSeconds: t });
      const dist = solvePaceTimeDistance({ solveFor: "distance", timeSeconds: t, paceSecPerKm: p });
      expect(pace?.paceSecPerKm).toBeCloseTo(p, 8);
      expect(dist?.distanceKm).toBeCloseTo(d, 8);
      expect(paceFrom(t, d)).toBeCloseTo(p, 8);
    });
  });

  it("solvePaceTimeDistance: szybsze tempo ⇒ krótszy czas; dłuższy dystans ⇒ dłuższy czas", () => {
    forAll(14, (rnd) => {
      const d = float(rnd, 0.4, 100);
      const p = float(rnd, 120, 900);
      const time = (dist: number, pace: number) =>
        (solvePaceTimeDistance({ solveFor: "time", distanceKm: dist, paceSecPerKm: pace }) as { timeSeconds: number }).timeSeconds;
      expect(time(d, p - float(rnd, 0.5, 60))).toBeLessThan(time(d, p));
      expect(time(d + float(rnd, 0.1, 20), p)).toBeGreaterThan(time(d, p));
    });
  });
});

describe("prognozy: Riegel i wzór Danielsa–Gilberta", () => {
  it("Riegel: dłuższy dystans ⇒ dłuższy czas, ale wolniejsze tempo", () => {
    forAll(15, (rnd) => {
      const from = float(rnd, 1.5, 42);
      const t = float(rnd, 300, 15_000);
      const to1 = float(rnd, 1.5, 42);
      const to2 = to1 + float(rnd, 0.1, 20);
      const r1 = riegel(t, from, to1) as number;
      const r2 = riegel(t, from, to2) as number;
      expect(r2).toBeGreaterThan(r1);
      expect(r2 / to2).toBeGreaterThan(r1 / to1);
    });
  });

  it("Riegel: szybszy wynik wyjściowy ⇒ szybsza prognoza; ten sam dystans zwraca ten sam czas", () => {
    forAll(16, (rnd) => {
      const from = float(rnd, 1.5, 42);
      const to = float(rnd, 1.5, 42);
      const t = float(rnd, 300, 15_000);
      expect(riegel(t - float(rnd, 1, 100), from, to) as number).toBeLessThan(riegel(t, from, to) as number);
      expect(riegel(t, from, from)).toBeCloseTo(t, 6);
    });
  });

  it("Riegel: prognoza tam i z powrotem wraca do czasu wyjściowego", () => {
    forAll(17, (rnd) => {
      const a = float(rnd, 1.5, 42);
      const b = float(rnd, 1.5, 42);
      const t = float(rnd, 300, 15_000);
      expect(riegel(riegel(t, a, b) as number, b, a)).toBeCloseTo(t, 6);
    });
  });

  it("wzór Danielsa–Gilberta: dłuższy dystans ⇒ dłuższy czas; szybszy wynik ⇒ szybsza prognoza", () => {
    forAll(18, (rnd) => {
      const from = float(rnd, 3, 42);
      const t = from * float(rnd, 180, 450);
      const to1 = float(rnd, 3, 40);
      const to2 = to1 + float(rnd, 0.2, 2);
      const p1 = predictFromFormula(t, from, to1);
      const p2 = predictFromFormula(t, from, to2);
      const pf = predictFromFormula(t - float(rnd, 5, 60), from, to1);
      expect(p1).not.toBeNull();
      expect(p2).not.toBeNull();
      expect(pf).not.toBeNull();
      expect(p2 as number).toBeGreaterThan(p1 as number);
      expect(pf as number).toBeLessThan(p1 as number);
    });
  });

  it("wzór Danielsa–Gilberta: ten sam dystans zwraca ten sam czas", () => {
    forAll(19, (rnd) => {
      const d = float(rnd, 3, 42);
      const t = d * float(rnd, 180, 450);
      expect(predictFromFormula(t, d, d)).toBeCloseTo(t, 3);
    });
  });
});

describe("międzyczasy", () => {
  const STEPS = [0.5, 1, 2, 5, 10] as const;

  it("evenSplits: ostatni = czas całkowity na mecie, ściśle rosnące", () => {
    forAll(20, (rnd) => {
      const d = float(rnd, 1, 100);
      const t = float(rnd, 200, 40_000);
      const step = STEPS[int(rnd, 0, STEPS.length - 1)] ?? 1;
      const splits = evenSplits(d, t, step);
      if (Math.ceil(d / step - 1e-9) > 200) {
        expect(splits).toEqual([]);
        return;
      }
      expect(splits.length).toBeGreaterThan(0);
      const last = splits[splits.length - 1];
      expect(last?.distanceKm).toBeCloseTo(d, 9);
      expect(last?.elapsedSeconds).toBeCloseTo(t, 6);
      for (let i = 1; i < splits.length; i++) {
        expect(splits[i]?.elapsedSeconds).toBeGreaterThan(splits[i - 1]?.elapsedSeconds as number);
        expect(splits[i]?.distanceKm).toBeGreaterThan(splits[i - 1]?.distanceKm as number);
      }
    });
  });

  it("evenSplits: różnice międzyczasów sumują się do czasu całkowitego", () => {
    forAll(21, (rnd) => {
      const d = float(rnd, 1, 60);
      const t = float(rnd, 200, 30_000);
      let prev = 0;
      let sum = 0;
      for (const s of evenSplits(d, t, 1)) {
        sum += s.elapsedSeconds - prev;
        prev = s.elapsedSeconds;
      }
      expect(sum).toBeCloseTo(t, 6);
    });
  });

  it("negativeSplits: suma = czas całkowity, rosnące, pierwsza połowa nie szybsza od drugiej", () => {
    forAll(22, (rnd) => {
      const d = float(rnd, 2, 60);
      const t = float(rnd, 400, 30_000);
      const percent = float(rnd, 0, MAX_NEGATIVE_SPLIT_PERCENT);
      const splits = negativeSplits(d, t, 1, percent);
      expect(splits.length).toBeGreaterThan(0);
      const last = splits[splits.length - 1];
      expect(last?.distanceKm).toBeCloseTo(d, 9);
      expect(last?.elapsedSeconds).toBeCloseTo(t, 6);
      let prev = 0;
      for (const s of splits) {
        expect(s.elapsedSeconds).toBeGreaterThan(prev);
        prev = s.elapsedSeconds;
      }
      // czas na półmetku ≥ połowy czasu całkowitego
      const atHalf = negativeSplits(d, t, d / 2, percent)[0];
      expect(atHalf?.elapsedSeconds as number).toBeGreaterThanOrEqual(t / 2 - 1e-6);
    });
  });

  it("negativeSplits: 0% daje to samo co evenSplits, a poza zakresem lista jest pusta", () => {
    forAll(23, (rnd) => {
      const d = float(rnd, 2, 60);
      const t = float(rnd, 400, 30_000);
      expect(negativeSplits(d, t, 1, 0)).toEqual(evenSplits(d, t, 1));
      expect(negativeSplits(d, t, 1, MAX_NEGATIVE_SPLIT_PERCENT + float(rnd, 0.01, 50))).toEqual([]);
      expect(negativeSplits(d, t, 1, -float(rnd, 0.01, 50))).toEqual([]);
    });
  });
});

describe("strefy tętna", () => {
  it("Karvonen: strefy 1–5 rosnące, bez luk i nakładek, ostatnia kończy się na HRmax", () => {
    forAll(24, (rnd) => {
      const hrmax = int(rnd, 120, 230);
      const rest = int(rnd, 30, Math.min(100, hrmax - 40));
      const zones = karvonenZones(hrmax, rest);
      expect(zones).not.toBeNull();
      const z = zones as NonNullable<typeof zones>;
      expect(z.map((x) => x.zone)).toEqual([1, 2, 3, 4, 5]);
      expect(z[4]?.max).toBe(hrmax);
      for (const x of z) expect(x.max).toBeGreaterThanOrEqual(x.min);
      for (let i = 1; i < z.length; i++) expect(z[i]?.min).toBe((z[i - 1]?.max as number) + 1);
    });
  });

  it("Karvonen: null dla spoczynku ≥ HRmax", () => {
    forAll(25, (rnd) => {
      const hrmax = int(rnd, 100, 230);
      expect(karvonenZones(hrmax, hrmax + int(rnd, 0, 50))).toBeNull();
    });
  });

  it("strefy z HRmax: min ≤ max, wyższy HRmax ⇒ granice nie niższe", () => {
    forAll(26, (rnd) => {
      const hrmax = int(rnd, 120, 230);
      const zones = hrZonesFromHrmax(hrmax);
      const higher = hrZonesFromHrmax(hrmax + int(rnd, 1, 20));
      expect(zones.length).toBeGreaterThan(0);
      expect(higher.length).toBe(zones.length);
      zones.forEach((zone, i) => {
        if (zone.min !== null && zone.max !== null) expect(zone.max).toBeGreaterThanOrEqual(zone.min);
        const h = higher[i];
        if (zone.min !== null && h?.min != null) expect(h.min).toBeGreaterThanOrEqual(zone.min);
        if (zone.max !== null && h?.max != null) expect(h.max).toBeGreaterThanOrEqual(zone.max);
      });
    });
  });
});
