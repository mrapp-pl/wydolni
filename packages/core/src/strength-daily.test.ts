import { describe, expect, it } from "vitest";
import { strengthDays } from "./strength-daily";
import { dailyExportCsv } from "./daily-csv";
import type { StrengthExerciseLog, StrengthPrescription, StrengthSetLog } from "./strength";

function rx(id: string, over: Partial<StrengthPrescription> = {}): StrengthPrescription {
  return {
    id, sessionId: "s1", position: 1, exercise: "hip thrust", catalogKey: null, repsText: "10", sets: 3, rir: "rir2",
    tempo: "2011", restText: "150s", loadText: "40kg", coachComment: "", videoUrl: "", optional: false, ...over,
  };
}
const set = (n: number, over: Partial<StrengthSetLog> = {}): StrengthSetLog => ({
  id: `x${n}`, exerciseLogId: "l", setNo: n, side: null, repsDone: null, distanceM: null, loadKg: null, rir: null, done: true, ...over,
});
function log(prescriptionId: string, loggedAt: string, sets: StrengthSetLog[], over: Partial<StrengthExerciseLog> = {}): StrengthExerciseLog {
  return { id: `l-${prescriptionId}`, prescriptionId, athleteId: "a", status: "done", substitute: "", athleteNote: "", coachReply: "", loggedAt, sets, ...over };
}

describe("strengthDays", () => {
  it("sums ticked sets and tonnage per local day, one session counted once", () => {
    const rxs = [rx("p1"), rx("p2", { repsText: "8", sets: 2, loadText: "20kg" })];
    const logs = [
      log("p1", "2026-12-01T10:00:00Z", [set(1), set(2), set(3)]),
      log("p2", "2026-12-01T10:20:00Z", [set(1), set(2, { done: false })]),
    ];
    expect(strengthDays([{ prescriptions: rxs, logs }])).toEqual([{ day: "2026-12-01", sessions: 1, sets: 4, tonnageKg: 1360 }]);
  });

  it("uses the Warsaw day across midnight (23:30 UTC is already the next local day, 22:30 UTC is not)", () => {
    const logs = [log("p1", "2026-12-01T23:30:00Z", [set(1)]), log("p1", "2026-12-01T22:30:00Z", [set(2)], { id: "l2" })];
    const days = strengthDays([{ prescriptions: [rx("p1")], logs: [logs[0]!] }, { prescriptions: [rx("p1", { sessionId: "s2" })], logs: [logs[1]!] }]);
    expect(days).toEqual([
      { day: "2026-12-01", sessions: 1, sets: 1, tonnageKg: 400 },
      { day: "2026-12-02", sessions: 1, sets: 1, tonnageKg: 400 },
    ]);
  });

  it("ignores skipped exercises, logs without ticked sets, unknown prescriptions and bad timestamps", () => {
    const logs = [
      log("p1", "2026-12-03T10:00:00Z", [set(1)], { status: "skipped" }),
      log("p1", "2026-12-04T10:00:00Z", [set(1, { done: false })]),
      log("nope", "2026-12-05T10:00:00Z", [set(1)]),
      log("p1", "not a date", [set(1)]),
    ];
    expect(strengthDays([{ prescriptions: [rx("p1")], logs }])).toEqual([]);
  });

  it("unilateral sets and bodyweight: tonnage only where a load is known", () => {
    const days = strengthDays([{
      prescriptions: [rx("p1", { repsText: "8+8", sets: 1, loadText: "10kg" }), rx("p2", { loadText: "", sets: 1 })],
      logs: [log("p1", "2026-12-01T10:00:00Z", [set(1, { side: "left" }), set(1, { side: "right" })]), log("p2", "2026-12-01T10:10:00Z", [set(1)])],
    }]);
    expect(days).toEqual([{ day: "2026-12-01", sessions: 1, sets: 3, tonnageKg: 160 }]);
  });
});

describe("dailyExportCsv with strength", () => {
  it("fills the three trailing columns and leaves them empty without data", () => {
    const csv = dailyExportCsv({
      from: "2026-12-01", to: "2026-12-03",
      meals: [{ day: "2026-12-01", kcal: 100, protein_g: 1, carbs_g: 1, fat_g: 1 }],
      strength: [{ day: "2026-12-02", sessions: 1, sets: 9, tonnageKg: 2450 }, { day: "2026-12-03", sessions: 1, sets: 4, tonnageKg: 0 }],
    });
    const rows = csv.replace(/^﻿/, "").split("\r\n").filter(Boolean).slice(1);
    expect(rows).toEqual(["2026-12-01;100;1,0;1,0;1,0;;;;;;;;;;;;", "2026-12-02;;;;;;;;;;;;;;1;9;2450", "2026-12-03;;;;;;;;;;;;;;1;4;"]);
  });

  it("counts a session plus the accessory block on the same day as one session, with both in the volume", () => {
    const main = { prescriptions: [rx("p1")], logs: [log("p1", "2026-12-04T10:00:00Z", [set(1), set(2)])] };
    const acc = { prescriptions: [rx("a1", { sessionId: "acc" })], logs: [log("a1", "2026-12-04T10:40:00Z", [set(1)])], accessory: true };
    expect(strengthDays([main, acc])).toEqual([{ day: "2026-12-04", sessions: 1, sets: 3, tonnageKg: 1200 }]);
  });

  it("counts a day with only the accessory block as one session", () => {
    const acc = { prescriptions: [rx("a1", { sessionId: "acc" })], logs: [log("a1", "2026-12-05T10:00:00Z", [set(1)])], accessory: true };
    expect(strengthDays([acc])).toEqual([{ day: "2026-12-05", sessions: 1, sets: 1, tonnageKg: 400 }]);
  });
});
