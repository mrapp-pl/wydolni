import { describe, expect, it } from "vitest";
import { distanceToMetres, matchHistoryExercise, parseHistoryDay, parseStrengthHistoryCsv } from "./strength-history-csv";

// Hand-written fixtures in the shape of the apps' per-set exports (not real user data).
const STRONG = [
  "Date;Workout Name;Duration;Exercise Name;Set Order;Weight;Reps;Distance;Seconds;Notes;Workout Notes;RPE",
  "2026-11-02 18:05:00;Nogi;55m;Squat (Barbell);1;100;5;0;0;;;8",
  "2026-11-02 18:05:00;Nogi;55m;Squat (Barbell);2;100;5;0;0;;;8.5",
  "2026-11-02 18:05:00;Nogi;55m;Squat (Barbell);2;100;5;0;0;;;8.5", // duplicate row
  "2026-11-02 18:05:00;Nogi;55m;Rest Timer;Rest Timer;0;0;0;90;;;", // not a set
  "2026-11-02 18:05:00;Nogi;55m;Pull Up;1;0;8;0;0;;;", // bodyweight, no RPE
  "2026-11-02 18:05:00;Nogi;55m;Zercher Sandbag Hold;1;40;0;30;0;;;", // unknown, distance in metres
  "2026-11-05 07:30:00;Góra;48m;Bench Press (Dumbbell);1;\"27,5\";10;0;0;;;7",
].join("\n");

const STRONG_LBS = [
  "Date,Workout Name,Exercise Name,Set Order,Weight,Weight Unit,Reps,RPE,Distance,Distance Unit,Seconds,Notes,Workout Notes,Workout Duration",
  "2026-11-03 17:00:00,Push,Bench Press (Barbell),1,225,lbs,5,,0,,0,,,45m",
].join("\n");

const HEVY = [
  '"title","start_time","end_time","description","exercise_title","superset_id","exercise_notes","set_index","set_type","weight_kg","reps","distance_km","duration_seconds","rpe"',
  '"Push Day","28 Dec 2025, 18:05","28 Dec 2025, 19:10","","Bench Press (Barbell)","","","0","warmup","40","10","","",""',
  '"Push Day","28 Dec 2025, 18:05","28 Dec 2025, 19:10","","Bench Press (Barbell)","","","1","normal","80","8","","","9"',
  '"Push Day","28 Dec 2025, 18:05","28 Dec 2025, 19:10","","Farmers Walk","","","0","normal","32","","0.04","",""',
].join("\n");

const HEVY_LBS = [
  "title,start_time,end_time,description,exercise_title,superset_id,exercise_notes,set_index,set_type,weight_lbs,reps,distance_miles,duration_seconds,rpe",
  "Legs,2025-12-30T08:00:00Z,2025-12-30T09:00:00Z,,Deadlift (Barbell),,,0,normal,315,3,,,",
].join("\n");

describe("parseHistoryDay", () => {
  it("reads the apps' date shapes", () => {
    expect(parseHistoryDay("2026-11-02 18:05:00")).toBe("2026-11-02");
    expect(parseHistoryDay("2025-12-30T08:00:00Z")).toBe("2025-12-30");
    expect(parseHistoryDay("28 Dec 2025, 18:05")).toBe("2025-12-28");
    expect(parseHistoryDay("28.12.2025")).toBe("2025-12-28");
    expect(parseHistoryDay("Dec 28")).toBeNull();
    expect(parseHistoryDay("2025-12-30T23:99:00Z")).toBeNull();
    expect(parseHistoryDay("2025-02-30")).toBeNull();
  });
});

describe("parseHistoryDay with a time zone", () => {
  it("takes the Warsaw day of a zoned moment, the written date otherwise", () => {
    expect(parseHistoryDay("2025-12-30T23:30:00Z")).toBe("2025-12-31"); // 00:30 in Warsaw
    expect(parseHistoryDay("2025-12-30T22:30:00Z")).toBe("2025-12-30"); // 23:30 in Warsaw
    expect(parseHistoryDay("2026-07-01T22:30:00Z")).toBe("2026-07-02"); // summer, UTC+2
    expect(parseHistoryDay("2025-12-30T19:00:00-05:00")).toBe("2025-12-31"); // 01:00 in Warsaw
    expect(parseHistoryDay("2025-12-30 23:30:00 +0000")).toBe("2025-12-31");
    expect(parseHistoryDay("2025-12-30 23:30:00")).toBe("2025-12-30"); // no zone: already local
  });
});

describe("distanceToMetres", () => {
  it("converts the units used by the exports", () => {
    expect(distanceToMetres(1.5, "km")).toBe(1500);
    expect(distanceToMetres(1, "mi")).toBe(1609);
    expect(distanceToMetres(30, "m")).toBe(30);
    expect(distanceToMetres(100, "ft")).toBe(30);
    expect(distanceToMetres(30, "")).toBe(30);
    expect(distanceToMetres(0, "km")).toBeNull();
    expect(distanceToMetres(null, "km")).toBeNull();
  });
});

describe("matchHistoryExercise", () => {
  it("maps 'Name (Equipment)' carefully", () => {
    expect(matchHistoryExercise("Squat (Barbell)")?.key).toBe("back-squat");
    expect(matchHistoryExercise("Bench Press (Barbell)")?.key).toBe("bench-press");
    expect(matchHistoryExercise("Bench Press (Dumbbell)")?.key).toBe("dumbbell-bench-press");
    expect(matchHistoryExercise("Pull Up")?.key).toBe("pull-up");
    expect(matchHistoryExercise("Squat (Dumbbell)")).toBeNull(); // never the barbell squat
    expect(matchHistoryExercise("Zercher Sandbag Hold")).toBeNull();
  });
});

describe("parseStrengthHistoryCsv (#2177)", () => {
  it("Strong (semicolons, decimal comma): sessions by date + workout, rest timers skipped, duplicates once", () => {
    const r = parseStrengthHistoryCsv(STRONG);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const v = r.value;
    expect(v.format).toBe("strong");
    expect(v.sessions.map((s) => [s.date, s.workout, s.exercises.length])).toEqual([["2026-11-02", "Nogi", 3], ["2026-11-05", "Góra", 1]]);
    const squat = v.sessions[0]!.exercises[0]!;
    expect(squat).toMatchObject({ name: "Squat (Barbell)", catalogKey: "back-squat" });
    expect(squat.sets).toEqual([
      { reps: 5, loadKg: 100, rir: 2, distanceM: null },
      { reps: 5, loadKg: 100, rir: 2, distanceM: null }, // RPE 8.5 → RIR 1.5 → 2
    ]);
    expect(v.sessions[0]!.exercises[1]!.sets[0]).toEqual({ reps: 8, loadKg: null, rir: null, distanceM: null }); // bodyweight, missing RPE
    expect(v.sessions[0]!.exercises[2]!.sets[0]).toMatchObject({ loadKg: 40, distanceM: 30 });
    expect(v.sessions[1]!.exercises[0]!.sets[0]).toMatchObject({ loadKg: 27.5, reps: 10, rir: 3 });
    expect(v).toMatchObject({ sets: 5, skipped: 1, duplicates: 1, unknownExercises: ["Zercher Sandbag Hold"] });
  });

  it("Strong with a Weight Unit column in lbs → kg (rounded to 0.25 kg)", () => {
    const r = parseStrengthHistoryCsv(STRONG_LBS);
    expect(r.ok && r.value.sessions[0]!.exercises[0]!.sets[0]!.loadKg).toBe(102); // 225 lb = 102.06 kg
  });

  it("Strong without a unit column takes the chosen unit", () => {
    const r = parseStrengthHistoryCsv(STRONG, { unit: "lbs" });
    expect(r.ok && r.value.sessions[0]!.exercises[0]!.sets[0]!.loadKg).toBe(45.25); // 100 lb
  });

  it("Hevy (kg): warm-ups skipped, distance in km → m, RPE → RIR", () => {
    const r = parseStrengthHistoryCsv(HEVY);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.value.format).toBe("hevy");
    const [bench, walk] = r.value.sessions[0]!.exercises;
    expect(bench).toMatchObject({ catalogKey: "bench-press", sets: [{ reps: 8, loadKg: 80, rir: 1, distanceM: null }] });
    expect(walk!.sets[0]).toEqual({ reps: null, loadKg: 32, rir: null, distanceM: 40 });
    expect(r.value).toMatchObject({ sets: 2, skipped: 1 });
  });

  it("Hevy in lbs → kg", () => {
    const r = parseStrengthHistoryCsv(HEVY_LBS);
    expect(r.ok && r.value.sessions[0]).toMatchObject({ date: "2025-12-30", exercises: [{ catalogKey: "deadlift", sets: [{ loadKg: 143, reps: 3 }] }] });
  });

  it("empty or unknown files are refused", () => {
    expect(parseStrengthHistoryCsv("")).toEqual({ ok: false, error: "empty" });
    expect(parseStrengthHistoryCsv("a,b,c\n1,2,3")).toEqual({ ok: false, error: "format" });
    expect(parseStrengthHistoryCsv(STRONG.split("\n")[0]!)).toEqual({ ok: false, error: "empty" });
  });
});

describe("mapping to plan and log rows", () => {
  it("prescription text, week numbers and the stored time", async () => {
    const { historyLoggedAt, historyPrescription, historyWeekNumber } = await import("./strength-history-csv");
    expect(historyPrescription({ name: "Squat (Barbell)", catalogKey: "back-squat", sets: [{ reps: 5, loadKg: 100, rir: 2, distanceM: null }, { reps: 5, loadKg: 102.5, rir: 1, distanceM: null }] }))
      .toEqual({ exercise: "Squat (Barbell)", catalogKey: "back-squat", repsText: "5", sets: 2, loadText: "102,5 kg" });
    expect(historyPrescription({ name: "Farmers Walk", catalogKey: null, sets: [{ reps: null, loadKg: 32, rir: null, distanceM: 40 }] }).repsText).toBe("40m");
    expect(historyPrescription({ name: "Pull Up", catalogKey: "pull-up", sets: [{ reps: 8, loadKg: null, rir: null, distanceM: null }] }).loadText).toBe("");
    expect(historyWeekNumber("2026-11-04", "2026-11-02")).toBe(1); // same Monday week
    expect(historyWeekNumber("2026-11-04", "2026-11-09")).toBe(2);
    expect(historyLoggedAt("2026-07-01")).toBe("2026-07-01T10:00:00.000Z"); // summer: UTC+2
    expect(historyLoggedAt("2026-12-01")).toBe("2026-12-01T11:00:00.000Z");
  });

  it("Strong reads the Distance Unit column (km and miles are not metres)", () => {
    const csv = [
      "Date,Workout Name,Exercise Name,Set Order,Weight,Weight Unit,Reps,RPE,Distance,Distance Unit,Seconds",
      "2026-11-03 17:00:00,Cardio,Sled Push,1,0,kg,0,,1.5,km,0",
      "2026-11-03 17:00:00,Cardio,Farmers Walk,1,32,kg,0,,0.1,mi,0",
      "2026-11-03 17:00:00,Cardio,Bear Crawl,1,0,kg,0,,20,m,0",
    ].join("\n");
    const r = parseStrengthHistoryCsv(csv);
    expect(r.ok && r.value.sessions[0]!.exercises.map((e) => e.sets[0]!.distanceM)).toEqual([1500, 161, 20]);
  });

  it("Hevy imperial exports read distance_miles", () => {
    const csv = [
      "title,start_time,end_time,description,exercise_title,superset_id,exercise_notes,set_index,set_type,weight_lbs,reps,distance_miles,duration_seconds,rpe",
      "Carry,2025-12-30 08:00:00,2025-12-30 09:00:00,,Farmers Walk,,,0,normal,70,,0.05,,",
    ].join("\n");
    const r = parseStrengthHistoryCsv(csv);
    expect(r.ok && r.value.sessions[0]!.exercises[0]!.sets[0]!.distanceM).toBe(80);
  });
});
