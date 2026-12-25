import { describe, expect, it } from "vitest";
import { addDays, isoWeekday } from "./calendar";
import { getUnit, isRotatedUnit, type Level } from "./catalog";
import {
  CALMER_FACTOR,
  type BlockInput,
  blockPeakKm,
  blockPhases,
  checkRaceSpacing,
  generateBlock,
  raceKind,
  recoveryAfterRace,
  toPlannedSession,
} from "./generator";
import { planWeekViolations, type StoredPlanDay } from "./plan-week";
import { weekVolumeKm } from "./rules";

const TODAY = "2026-11-02"; // poniedziałek
// Realistyczne km wyjściowe dla poziomu (A: < 25 km, C: ≥ 50 km — trainingLevel).
const LEVEL_BASES: Record<Level, number[]> = { A: [15, 20, 25, 35], B: [20, 30, 45, 60], C: [35, 50, 70, 90] };

const input = (over: Partial<BlockInput> = {}): BlockInput => ({
  race: { date: addDays(TODAY, 10 * 7 - 1), distanceKm: 10, name: "Dycha", priority: "A" },
  today: TODAY,
  level: "B",
  baseWeeklyKm: 40,
  t10k: 240,
  ...over,
});

describe("raceKind i fazy", () => {
  it("rozpoznaje dystans", () => {
    expect(raceKind(5)).toBe("5k");
    expect(raceKind(10)).toBe("10k");
    expect(raceKind(21.0975)).toBe("hm");
    expect(raceKind(42.195)).toBe("marathon");
  });

  it("fazy wstecz od startu: B → B+ → S → T", () => {
    expect(blockPhases(10, "10k")).toEqual(["B", "B", "B+", "B+", "S", "S", "S", "S", "S", "T"]);
    const hm = blockPhases(12, "hm");
    expect(hm.slice(-2)).toEqual(["T", "T"]);
    expect(hm.filter((p) => p === "S").length).toBeLessThanOrEqual(6);
    expect(blockPhases(1, "10k")).toEqual(["T"]);
    expect(blockPhases(0, "10k")).toEqual([]);
  });
});

describe("blockPeakKm", () => {
  it("the first week does not repeat the units of the week before the block", () => {
    const units = (block: ReturnType<typeof generateBlock>) => block.days.flatMap((d) => (d.week === 1 && d.unit && isRotatedUnit(getUnit(d.unit)!) ? [d.unit] : []));
    const first = units(generateBlock(input()));
    expect(first.length).toBeGreaterThan(0);
    const again = units(generateBlock({ ...input(), lastUnits: first }));
    expect(again.length).toBeGreaterThan(0);
    expect(again.filter((u) => first.includes(u))).toEqual([]);
  });

  it("szczyt bez tygodnia startu (test #5: poziom A, 20 km, półmaraton za 14 tygodni)", () => {
    const block = generateBlock(
      input({ level: "A", baseWeeklyKm: 20, race: { date: addDays(TODAY, 14 * 7 - 1), distanceKm: 21.0975, name: "HM", priority: "A" } }),
    );
    const race = block.weeks.at(-1)!;
    expect(race.kind).toBe("race");
    const training = block.weeks.filter((w) => w.kind !== "race").map((w) => w.volumeKm);
    expect(blockPeakKm(block.weeks)).toBe(Math.max(...training));
    expect(race.volumeKm).toBeGreaterThan(blockPeakKm(block.weeks));
  });

  it("sam tydzień startu albo pusty blok", () => {
    expect(blockPeakKm([{ kind: "race", volumeKm: 30 }])).toBe(30);
    expect(blockPeakKm([])).toBe(0);
  });
});

describe("generateBlock", () => {
  it("start A za 10 tygodni: 10 tygodni, start w niedzielę ostatniego tygodnia, bez naruszeń", () => {
    const block = generateBlock(input());
    expect(block.start).toBe("2026-11-02");
    expect(block.weeks).toHaveLength(10);
    expect(block.violations).toEqual([]);
    const race = block.days.find((d) => d.kind === "race");
    expect(race?.date).toBe("2027-01-10");
    expect(block.weeks.at(-1)!.kind).toBe("race");
  });

  it("co 4. tydzień regeneracyjny (−20%, jeden akcent)", () => {
    const block = generateBlock(input({ race: { date: addDays(TODAY, 14 * 7 - 1), distanceKm: 21.0975, name: "HM", priority: "A" } }));
    const kinds = block.weeks.map((w) => w.kind);
    expect(kinds[3]).toBe("recovery");
    expect(kinds[7]).toBe("recovery");
    const w3 = block.weeks[2]!.volumeKm;
    const w4 = block.weeks[3]!.volumeKm;
    expect(w4).toBeLessThanOrEqual(w3 * 0.8 + 1e-9);
    const quality = block.days.filter((d) => d.week === 4 && d.quality && !d.long);
    expect(quality.length).toBeLessThanOrEqual(1);
    expect(block.violations).toEqual([]);
  });

  it("objętość rośnie maks. 10% tygodniowo i nie przekracza szczytu poziomu", () => {
    const block = generateBlock(input({ baseWeeklyKm: 50, level: "C", race: { date: addDays(TODAY, 16 * 7 - 1), distanceKm: 21.0975, name: "HM", priority: "A" } }));
    let last: number | null = null;
    for (const w of block.weeks) {
      if (w.kind !== "build") continue;
      if (last !== null) expect(w.volumeKm).toBeLessThanOrEqual(last * 1.1 + 1e-9);
      expect(w.volumeKm).toBeLessThanOrEqual(75);
      last = w.volumeKm;
    }
    expect(Math.max(...block.weeks.map((w) => w.volumeKm))).toBeGreaterThan(60);
  });

  it("dni: akcent w poniedziałek i czwartek, długi w niedzielę", () => {
    const block = generateBlock(input());
    const week2 = block.days.filter((d) => d.week === 2);
    expect(week2.find((d) => isoWeekday(d.date) === 1)?.quality).toBe(true);
    expect(week2.find((d) => isoWeekday(d.date) === 7)?.long).toBe(true);
    // wt. i pt. wolne przy 5 dniach
    expect(week2.some((d) => isoWeekday(d.date) === 2 || isoWeekday(d.date) === 5)).toBe(false);
    expect(weekVolumeKm({ sessions: week2.map((d) => ({ date: d.date, distanceKm: d.distanceKm })) })).toBe(block.weeks[1]!.volumeKm);
  });

  it("fazy dobierają jednostki z katalogu: S 10K = S1–S5, B+ = V w drugim akcencie", () => {
    const block = generateBlock(input({ level: "C", baseWeeklyKm: 55 }));
    const sWeeks = block.weeks.filter((w) => w.phase === "S" && w.kind === "build").map((w) => w.index);
    const sUnits = block.days.filter((d) => sWeeks.includes(d.week) && isoWeekday(d.date) === 1).map((d) => d.unit);
    expect(sUnits.every((u) => u?.startsWith("S") || u?.startsWith("P"))).toBe(true);
    expect(sUnits[0]).toBe("S1");
    const bPlus = block.weeks.find((w) => w.phase === "B+" && w.kind === "build")!.index;
    expect(block.days.find((d) => d.week === bPlus && isoWeekday(d.date) === 4)?.unit).toMatch(/^V/);
  });

  it("poziom A nie dostaje jednostek, których unika (V, S, D3+)", () => {
    const block = generateBlock(input({ level: "A", baseWeeklyKm: 20 }));
    for (const d of block.days) {
      if (!d.unit) continue;
      expect(d.unit).not.toMatch(/^(V|S\d|D[3-9]|D10)/);
    }
    expect(block.violations).toEqual([]);
  });

  it("inny start (B) w bloku zastępuje akcent i długi", () => {
    const race5k = { date: addDays(TODAY, 5 * 7 + 5), distanceKm: 5, name: "Parkrun", priority: "B" as const, id: "r5" };
    const block = generateBlock(input({ otherRaces: [race5k] }));
    const week6 = block.days.filter((d) => d.week === 6);
    expect(week6.find((d) => d.kind === "race")?.raceId).toBe("r5");
    expect(week6.some((d) => d.long)).toBe(false);
    expect(week6.filter((d) => d.quality).length).toBeLessThanOrEqual(1);
    expect(block.violations).toEqual([]);
  });

  it("tydzień startu: akcent w tempie startowym 4 dni przed, przyspieszenia dzień przed", () => {
    const block = generateBlock(input());
    const raceDate = "2027-01-10";
    // S1 (4×1 km) albo inna jednostka S, jeśli S1 był tydzień wcześniej (rotacja)
    expect(block.days.find((d) => d.date === addDays(raceDate, -4))?.unit).toMatch(/^S/);
    expect(block.days.find((d) => d.date === addDays(raceDate, -1))?.unit).toBe("K10");
  });

  it("start w poniedziałek lub wtorek: taper przed startem, nie po nim (QA 2026-11-02)", () => {
    for (const offset of [0, 1]) {
      for (const dist of [5, 10, 21.0975, 42.195]) {
        for (const weeks of [3, 6, 10, 16]) {
          const raceDate = addDays(TODAY, weeks * 7 + offset); // pon. albo wt.
          const block = generateBlock(input({ race: { date: raceDate, distanceKm: dist, name: "A", priority: "A" } }));
          const label = `${dist} km / ${weeks} tyg. / ${isoWeekday(raceDate)}`;
          expect(block.violations, label).toEqual([]);
          expect(block.days.some((d) => d.kind === "race" && d.date === raceDate), label).toBe(true);
          expect(block.days.filter((d) => d.date > raceDate), label).toEqual([]);
          expect(block.days.find((d) => d.date === addDays(raceDate, -1))?.unit, label).toBe("K10");
          expect(block.days.filter((d) => d.long && d.date >= addDays(raceDate, -6)), label).toEqual([]);
          expect(block.weeks.at(-1)?.kind, label).toBe("race");
          expect(block.end, label).toBe(raceDate);
          // widok planu liczy reguły po tygodniach kalendarzowych (pon.–niedz.)
          const stored = (from: string): StoredPlanDay[] =>
            block.days
              .filter((d) => d.date >= from && d.date <= addDays(from, 6))
              .map((d) => ({ date: d.date, unit: d.unit ?? null, distanceKm: d.distanceKm, work: d.workKm, kind: d.kind, phase: d.phase }));
          const lastMonday = addDays(raceDate, -(isoWeekday(raceDate) - 1) - 7);
          expect(planWeekViolations(stored(lastMonday), stored(addDays(lastMonday, -7)), "B"), label).toEqual([]);
        }
      }
    }
  });

  it("start za blisko: brak tygodni", () => {
    const block = generateBlock(input({ race: { date: "2026-11-04", distanceKm: 10, name: "X", priority: "A" }, today: "2026-11-03" }));
    expect(block.weeks).toEqual([]);
    expect(block.days).toEqual([]);
  });

  it("siatka wejść: każdy blok bez naruszeń reguł", () => {
    const failures: string[] = [];
    const levels: Level[] = ["A", "B", "C"];
    for (const level of levels) {
      for (const base of LEVEL_BASES[level]) {
        for (const dist of [5, 10, 21.0975, 42.195]) {
          for (const weeks of [2, 3, 6, 8, 10, 13, 16, 20]) {
            for (const days of [4, 5, 6] as const) {
              for (const t10k of [200, 270, 360]) {
                const block = generateBlock({
                  race: { date: addDays(TODAY, weeks * 7 - 1), distanceKm: dist, name: "A", priority: "A" },
                  today: TODAY,
                  level,
                  baseWeeklyKm: base,
                  daysPerWeek: days,
                  t10k,
                  // starty B/C w środku dłuższych bloków (sobota tyg. 4, środa tyg. 6)
                  otherRaces:
                    weeks > 6
                      ? [
                          { date: addDays(TODAY, 3 * 7 + 5), distanceKm: 5, name: "B", priority: "B" },
                          { date: addDays(TODAY, 5 * 7 + 2), distanceKm: 10, name: "C", priority: "C" },
                        ]
                      : [],
                });
                if (block.violations.length > 0) {
                  failures.push(`${level}/${base}km/${dist}/${weeks}w/${days}d/${t10k}: ${block.violations.map((v) => `${v.code}@${v.week}`).join(",")}`);
                }
              }
            }
          }
        }
      }
    }
    expect(failures.slice(0, 20)).toEqual([]);
  }, 60_000); // duża siatka (~2000 bloków): na wolnym runnerze CI przekracza domyślne 5 s
});

describe("odstępy między startami", () => {
  it("po 5K/10K 10–14 dni, po HM 3–4 tyg., po maratonie 6–8 tyg.", () => {
    expect(recoveryAfterRace(10)).toEqual({ min: 10, max: 14 });
    expect(recoveryAfterRace(21.0975)).toEqual({ min: 21, max: 28 });
    expect(recoveryAfterRace(42.195)).toEqual({ min: 42, max: 56 });
  });

  it("ostrzega przed zbyt bliskim mocnym startem", () => {
    const w = checkRaceSpacing([
      { id: "a", date: "2026-11-08", distanceKm: 5, priority: "B", name: "5K" },
      { id: "b", date: "2026-11-15", distanceKm: 10, priority: "A", name: "10K" },
      { id: "c", date: "2026-11-20", distanceKm: 5, priority: "C", name: "parkrun" },
    ]);
    expect(w).toHaveLength(1);
    expect(w[0]).toMatchObject({ raceId: "b", previousId: "a", gapDays: 7, minDays: 10 });
  });

  it("writes the gap with the right word form (1 dzień, 7 dni)", () => {
    const at = (date: string) => checkRaceSpacing([
      { id: "a", date: "2026-11-14", distanceKm: 5, priority: "B", name: "5K" },
      { id: "b", date, distanceKm: 10, priority: "A", name: "10K" },
    ])[0]?.message ?? "";
    expect(at("2026-11-15")).toContain("1 dzień po starcie");
    expect(at("2026-11-21")).toContain("7 dni po starcie");
  });

  it("HM min. 5 tygodni przed startem A na 10 km", () => {
    const w = checkRaceSpacing([
      { id: "hm", date: "2026-03-01", distanceKm: 21.0975, priority: "B", name: "HM" },
      { id: "10k", date: "2026-03-29", distanceKm: 10, priority: "A", name: "10K" },
    ]);
    expect(w[0]?.minDays).toBe(35);
    expect(checkRaceSpacing([
      { id: "hm", date: "2026-03-01", distanceKm: 21.0975, priority: "B", name: "HM" },
      { id: "10k", date: "2026-04-12", distanceKm: 10, priority: "A", name: "10K" },
    ])).toEqual([]);
  });
});

describe("toPlannedSession", () => {
  it("bieg: przenosi datę, jednostkę, dystans i km w strefach", () => {
    const work = { E: 4, M: 3 };
    expect(toPlannedSession({ date: "2026-11-03", kind: "run", unit: "P4", distanceKm: 10, workKm: work })).toEqual({
      date: "2026-11-03",
      unit: "P4",
      distanceKm: 10,
      workKm: work,
    });
  });

  it("bieg bez jednostki: nie dodaje klucza unit", () => {
    const s = toPlannedSession({ date: "2026-11-03", kind: "run", distanceKm: 6, workKm: {} });
    expect("unit" in s).toBe(false);
  });

  it("start: liczy się do km, ale nie jest jakościowy ani długi i nie niesie stref", () => {
    const s = toPlannedSession({ date: "2026-11-08", kind: "race", unit: "P4", distanceKm: 21.0975, workKm: { E: 5 } });
    expect(s).toEqual({ date: "2026-11-08", distanceKm: 21.0975, quality: false, long: false });
  });
});

describe("spokojniejszy plan (calmer)", () => {
  const hm = (over: Partial<BlockInput> = {}) =>
    input({ race: { date: addDays(TODAY, 14 * 7 - 1), distanceKm: 21.0975, name: "HM", priority: "A" }, baseWeeklyKm: 45, ...over });
  const qualityPerWeek = (b: ReturnType<typeof generateBlock>) =>
    b.weeks.map((w) => b.days.filter((d) => d.week === w.index && d.quality && !d.long).length);

  it("jeden akcent w tygodniu zamiast dwóch, bez naruszeń reguł", () => {
    const normal = generateBlock(hm());
    const calm = generateBlock(hm({ calmer: true }));
    expect(Math.max(...qualityPerWeek(normal))).toBe(2);
    expect(Math.max(...qualityPerWeek(calm))).toBeLessThanOrEqual(1);
    expect(calm.violations).toEqual([]);
  });

  it("niższy szczyt objętości i krótszy najdłuższy bieg", () => {
    const normal = generateBlock(hm({ level: "C", baseWeeklyKm: 70 }));
    const calm = generateBlock(hm({ level: "C", baseWeeklyKm: 70, calmer: true }));
    expect(blockPeakKm(calm.weeks)).toBeLessThanOrEqual(blockPeakKm(normal.weeks));
    const longest = (b: typeof calm) => Math.max(...b.days.filter((d) => d.long).map((d) => d.distanceKm));
    expect(longest(calm)).toBeLessThan(longest(normal));
    expect(longest(calm)).toBeLessThanOrEqual(Math.floor(24 * CALMER_FACTOR));
  });

  it("calmer: false i brak pola dają ten sam plan co dotąd; start i liczba tygodni bez zmian", () => {
    expect(generateBlock(hm({ calmer: false }))).toEqual(generateBlock(hm()));
    const calm = generateBlock(hm({ calmer: true }));
    expect(calm.weeks).toHaveLength(14);
    expect(calm.days.find((d) => d.kind === "race")?.distanceKm).toBeCloseTo(21.0975);
  });
});
