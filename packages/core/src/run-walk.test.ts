import { describe, expect, it } from "vitest";
import { isoWeekday } from "./calendar";
import {
  buildRunWalkSession,
  RUN_WALK_LEVELS,
  RUN_WALK_MINUTES,
  RUN_WALK_STAGES,
  runWalkPlan,
  runWalkTimeline,
  segmentAt,
  stageFromParam,
  stageDurationS,
  stageRunMin,
  strollerSteps,
  validTrainingDays,
} from "./run-walk";

describe("drabina marszobiegu", () => {
  it("bieg w treningu rośnie najwyżej o 5 min na tydzień, odcinki się wydłużają, kończy 30 min ciągiem", () => {
    const runs = RUN_WALK_STAGES.map(stageRunMin);
    expect(runs).toEqual([8, 12, 15, 20, 21, 24, 28, 25, 28, 30]);
    for (let i = 1; i < runs.length; i++) expect(runs[i]! - runs[i - 1]!).toBeLessThanOrEqual(5);
    for (let i = 1; i < RUN_WALK_STAGES.length; i++) expect(RUN_WALK_STAGES[i]!.runMin).toBeGreaterThan(RUN_WALK_STAGES[i - 1]!.runMin);
    expect(RUN_WALK_STAGES.at(-1)).toMatchObject({ reps: 1, runMin: 30, walkMin: 0 });
  });

  it("czas treningu: rozgrzewka + bieg + marsze między odcinkami + marsz na koniec", () => {
    expect(stageDurationS(RUN_WALK_STAGES[0]!)).toBe((5 + 8 + 7 * 2 + 5) * 60);
    expect(stageDurationS(RUN_WALK_STAGES.at(-1)!)).toBe(40 * 60);
  });
});

describe("validTrainingDays", () => {
  it("trzy dni, nigdy dwa pod rząd (także niedziela → poniedziałek)", () => {
    expect(validTrainingDays([2, 4, 6])).toBe(true);
    expect(validTrainingDays([1, 3, 5])).toBe(true);
    expect(validTrainingDays([1, 4, 6])).toBe(true);
    expect(validTrainingDays([1, 2, 5])).toBe(false);
    expect(validTrainingDays([1, 3, 7])).toBe(false);
    expect(validTrainingDays([2, 4])).toBe(false);
    expect(validTrainingDays([2, 4, 8])).toBe(false);
  });
});

describe("runWalkPlan", () => {
  it("od zera: 10 tygodni po 3 treningi od najbliższego poniedziałku, w wybrane dni", () => {
    const plan = runWalkPlan({ start: "zero", today: "2026-11-18", days: [1, 3, 5] });
    expect(plan).toMatchObject({ start: "2026-11-23", end: "2027-01-31", weeks: 10 });
    expect(plan.sessions).toHaveLength(30);
    expect(plan.sessions.slice(0, 3).map((s) => s.date)).toEqual(["2026-11-23", "2026-11-25", "2026-11-27"]);
    expect(plan.sessions.every((s) => [1, 3, 5].includes(isoWeekday(s.date)))).toBe(true);
    expect(plan.sessions.filter((s) => s.final)).toHaveLength(1);
    expect(plan.sessions.at(-1)).toMatchObject({ date: "2027-01-29", week: 10, final: true, durationS: 2400 });
  });

  it("po przerwie zaczyna wyżej; w poniedziałek startuje od dziś; złe dni → domyślne wt-czw-sob", () => {
    expect(runWalkPlan({ start: "break_long", today: "2026-11-16" })).toMatchObject({ start: "2026-11-16", weeks: 7 });
    const short = runWalkPlan({ start: "break_short", today: "2026-11-16", days: [1, 2, 3] });
    expect(short.weeks).toBe(5);
    expect(short.sessions[0]).toMatchObject({ date: "2026-11-17", stage: { stage: 6 } });
  });
});

describe("buildRunWalkSession (sesja na dziś)", () => {
  for (const level of RUN_WALK_LEVELS) {
    for (const minutes of RUN_WALK_MINUTES) {
      it(`${level} ${minutes} min: suma odcinków = czas, marsz na początku i końcu, jest bieg`, () => {
        const s = buildRunWalkSession({ level, minutes });
        expect(s.segments.reduce((a, x) => a + x.seconds, 0)).toBe(minutes * 60);
        expect(s.segments[0]?.kind).toBe("warmup");
        expect(s.segments.at(-1)?.kind).toBe("cooldown");
        expect(s.runSeconds).toBeGreaterThan(0);
      });
    }
  }

  it("progresja: bieg niemalejący wraz z poziomem (pierwszy raz ≤ powrót ≤ dobrze)", () => {
    for (const minutes of RUN_WALK_MINUTES) {
      const run = (level: (typeof RUN_WALK_LEVELS)[number]) => buildRunWalkSession({ level, minutes }).runSeconds;
      expect(run("pierwszy-raz")).toBeLessThanOrEqual(run("powrot"));
      expect(run("powrot")).toBeLessThanOrEqual(run("dobrze"));
    }
  });

  it("pierwszy raz: bieg 1 min, marsz 2 min (etap 1 drabiny)", () => {
    const s = buildRunWalkSession({ level: "pierwszy-raz", minutes: 20 });
    expect(s.segments[1]).toEqual({ kind: "run", seconds: 60 });
    expect(s.segments[2]).toEqual({ kind: "walk", seconds: 120 });
  });
});

describe("runWalkTimeline i segmentAt", () => {
  it("czas całkowity zgadza się ze stageDurationS dla wszystkich etapów 1–10", () => {
    for (const s of RUN_WALK_STAGES) {
      const tl = runWalkTimeline(s);
      expect(tl.totalS).toBe(stageDurationS(s));
      expect(tl.segments[0]).toMatchObject({ phase: "warmup", startS: 0, endS: 300 });
      expect(tl.segments.at(-1)).toMatchObject({ phase: "cooldown", endS: tl.totalS });
      expect(tl.segments.filter((x) => x.phase === "run")).toHaveLength(s.reps);
      expect(tl.segments.filter((x) => x.phase === "walk")).toHaveLength(s.walkMin > 0 ? s.reps - 1 : 0);
      tl.segments.forEach((x, i) => {
        if (i > 0) expect(x.startS).toBe(tl.segments[i - 1]!.endS);
      });
    }
  });

  it("etap 1: kolejność faz i granice odcinków", () => {
    const tl = runWalkTimeline(RUN_WALK_STAGES[0]!);
    expect(tl.segments.slice(0, 4).map((x) => [x.phase, x.rep, x.startS, x.endS])).toEqual([
      ["warmup", 0, 0, 300],
      ["run", 1, 300, 360],
      ["walk", 1, 360, 480],
      ["run", 2, 480, 540],
    ]);
  });

  it("etap 8 (bieg ciągły) nie ma marszów w części głównej", () => {
    const tl = runWalkTimeline(RUN_WALK_STAGES[7]!);
    expect(tl.segments.map((x) => x.phase)).toEqual(["warmup", "run", "cooldown"]);
  });

  it("t=0, granica odcinka, koniec i po końcu", () => {
    const tl = runWalkTimeline(RUN_WALK_STAGES[0]!);
    expect(segmentAt(tl, 0)).toMatchObject({ phase: "warmup", remainingS: 300, segmentProgress: 0, next: "run" });
    expect(segmentAt(tl, 299)).toMatchObject({ phase: "warmup", remainingS: 1 });
    expect(segmentAt(tl, 300)).toMatchObject({ phase: "run", rep: 1, remainingS: 60 });
    expect(segmentAt(tl, 390)).toMatchObject({ phase: "walk", rep: 1, remainingS: 90, segmentProgress: 0.25 });
    const last = segmentAt(tl, tl.totalS - 1);
    expect(last).toMatchObject({ phase: "cooldown", remainingS: 1, next: null });
    expect(segmentAt(tl, tl.totalS)).toMatchObject({ done: true, phase: null, totalProgress: 1 });
    expect(segmentAt(tl, tl.totalS + 100).done).toBe(true);
  });

  it("ujemny lub nieskończony czas nie psuje wyniku", () => {
    const tl = runWalkTimeline(RUN_WALK_STAGES[0]!);
    expect(segmentAt(tl, -5).phase).toBe("warmup");
    expect(segmentAt(tl, Number.NaN).phase).toBe("warmup");
  });
});

describe("stageFromParam", () => {
  it("poprawny numer etapu", () => {
    expect(stageFromParam("4").stage).toBe(4);
    expect(stageFromParam("10").stage).toBe(10);
  });
  it("brak, zero, poza zakresem i śmieci dają etap 1", () => {
    for (const raw of [null, "", "0", "11", "99", "abc", "-3", "2.5", "4; drop"]) {
      expect(stageFromParam(raw).stage).toBe(1);
    }
  });
});

describe("wersja z wózkiem (wysiłek zamiast tempa)", () => {
  it("suma sekund każdego etapu = czas treningu z drabiny", () => {
    for (const st of RUN_WALK_STAGES) {
      const total = strollerSteps(st).reduce((a, x) => a + x.seconds, 0);
      expect(total, `etap ${st.stage}`).toBe(stageDurationS(st));
    }
  });

  it("minuty biegu zgadzają się z drabiną, a odcinki są całymi minutami", () => {
    for (const st of RUN_WALK_STAGES) {
      const steps = strollerSteps(st);
      const run = steps.filter((x) => x.kind === "run").reduce((a, x) => a + x.seconds, 0);
      expect(run).toBe(stageRunMin(st) * 60);
      expect(steps.every((x) => x.seconds % 60 === 0 && x.seconds > 0)).toBe(true);
    }
  });

  it("zaczyna się rozgrzewką, kończy marszem, a ostatni bieg nie ma marszu po sobie", () => {
    const steps = strollerSteps(RUN_WALK_STAGES[0]!);
    expect(steps[0]!.kind).toBe("warmup");
    expect(steps.at(-1)!.kind).toBe("cooldown");
    expect(steps.at(-2)!.kind).toBe("run");
    expect(steps.filter((x) => x.kind === "run")).toHaveLength(8);
    expect(steps.filter((x) => x.kind === "walk")).toHaveLength(7);
  });

  it("etapy z biegiem ciągłym mają jeden bieg i brak marszów w środku", () => {
    const steps = strollerSteps(RUN_WALK_STAGES[9]!);
    expect(steps.map((x) => x.kind)).toEqual(["warmup", "run", "cooldown"]);
  });

  it("każdy odcinek ma opis wysiłku: bieg = rozmowny, reszta = marsz", () => {
    for (const x of strollerSteps(RUN_WALK_STAGES[3]!)) {
      expect(x.effort).toBe(x.kind === "run" ? "talk-jog" : x.kind === "warmup" ? "brisk-walk" : "easy-walk");
    }
  });
});
