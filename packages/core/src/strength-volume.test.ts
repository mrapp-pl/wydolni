import { describe, expect, it } from "vitest";
import type { StrengthExerciseLog, StrengthPrescription, StrengthSetLog } from "./strength";
import { strengthSessionDate, strengthVolumeWeeks } from "./strength-volume";

// Today Wed 16.12.2026; the 8 weeks start Mon 26.10.2026.
const TODAY = "2026-12-16";
let n = 0;
function rx(over: Partial<StrengthPrescription> = {}): StrengthPrescription {
  return { id: `rx${++n}`, sessionId: "s", position: 1, exercise: "przysiad", catalogKey: null, repsText: "5", sets: 3, rir: "", tempo: "", restText: "", loadText: "100kg", coachComment: "", videoUrl: "", optional: false, ...over };
}
function set(setNo: number, over: Partial<StrengthSetLog> = {}): StrengthSetLog {
  return { id: `x${++n}`, exerciseLogId: "l", setNo, side: null, repsDone: null, distanceM: null, loadKg: null, rir: null, done: true, ...over };
}
function log(prescription: StrengthPrescription, loggedAt: string, sets: StrengthSetLog[], status: StrengthExerciseLog["status"] = "done"): StrengthExerciseLog {
  return { id: `l${++n}`, prescriptionId: prescription.id, athleteId: "a", status, substitute: "", athleteNote: "", coachReply: "", loggedAt, sets };
}
/** One session on `day` (logged at 17:00 UTC) with a 3 × 5 × `kg` squat, all sets done. */
function squatSession(day: string | null, kg = 100, loggedDay: string | null = day) {
  const p = rx({ loadText: `${kg}kg` });
  return {
    session: { id: `s${++n}`, programId: "p", week: 1, label: "A", position: 1, plannedOn: day },
    items: [{ prescription: p, log: loggedDay ? log(p, `${loggedDay}T17:00:00Z`, [set(1), set(2), set(3)]) : null }],
  };
}

describe("strengthSessionDate", () => {
  it("is the day of the first log (Warsaw), else the planned date", () => {
    const s = squatSession("2026-12-14", 100, "2026-12-15");
    expect(strengthSessionDate(s.session, s.items)).toBe("2026-12-15");
    const planned = squatSession("2026-12-14", 100, null);
    expect(strengthSessionDate(planned.session, planned.items)).toBe("2026-12-14");
    const late = squatSession(null, 100, null);
    late.items[0]!.log = log(late.items[0]!.prescription, "2026-12-14T23:30:00Z", [set(1)]); // 0:30 on 15.12 in Warsaw
    expect(strengthSessionDate(late.session, late.items)).toBe("2026-12-15");
  });
});

describe("strengthVolumeWeeks (#2176)", () => {
  it("empty weeks are null; done sets and tonnage per week", () => {
    const t = strengthVolumeWeeks([squatSession("2026-12-14"), squatSession("2026-12-16", 80)], TODAY);
    expect(t.weeks).toHaveLength(8);
    expect(t.weeks[0]).toEqual({ weekStart: "2026-10-26", sets: null, tonnageKg: null });
    expect(t.weeks[7]).toEqual({ weekStart: "2026-12-14", sets: 6, tonnageKg: 3 * 5 * 100 + 3 * 5 * 80 });
    expect(t.setsChangePct).toBeNull(); // thin data
  });

  it("per-side sets count once; tonnage counts both sides", () => {
    const p = rx({ repsText: "8+8", sets: 2, loadText: "20kg" });
    const sides = [set(1, { side: "left" }), set(1, { side: "right" }), set(2, { side: "left" }), set(2, { side: "right" })];
    const t = strengthVolumeWeeks([{ session: { id: "u", programId: "p", week: 1, label: "A", position: 1, plannedOn: "2026-12-15" }, items: [{ prescription: p, log: log(p, "2026-12-15T17:00:00Z", sides) }] }], TODAY);
    expect(t.weeks[7]).toMatchObject({ sets: 2, tonnageKg: 4 * 8 * 20 });
  });

  it("bodyweight and distance exercises add sets, not tonnage", () => {
    const pull = rx({ exercise: "podciąganie", repsText: "8", loadText: "" });
    const carry = rx({ exercise: "spacer farmera", repsText: "40m", loadText: "" });
    const t = strengthVolumeWeeks([{
      session: { id: "b", programId: "p", week: 1, label: "B", position: 2, plannedOn: "2026-12-15" },
      items: [
        { prescription: pull, log: log(pull, "2026-12-15T17:00:00Z", [set(1), set(2)]) },
        { prescription: carry, log: log(carry, "2026-12-15T17:10:00Z", [set(1)]) },
      ],
    }], TODAY);
    expect(t.weeks[7]).toMatchObject({ sets: 3, tonnageKg: 0 });
  });

  it("sessions without a date and without logs, skipped exercises and future sessions are left out", () => {
    const p = rx();
    const skipped = { session: { id: "k", programId: "p", week: 1, label: "C", position: 3, plannedOn: "2026-12-15" }, items: [{ prescription: p, log: log(p, "2026-12-15T17:00:00Z", [set(1)], "skipped") }] };
    const t = strengthVolumeWeeks([squatSession(null, 100, null), skipped, squatSession("2026-12-18")], TODAY);
    expect(t.weeks.every((w) => w.sets === null)).toBe(true);
  });

  it("states the change of the last 3 weeks vs the first 3 only with 2+ training weeks in each", () => {
    const early = ["2026-10-27", "2026-11-03", "2026-11-10"].map((d) => squatSession(d, 100));
    const late = ["2026-12-01", "2026-12-08", "2026-12-15"].map((d) => squatSession(d, 120));
    const t = strengthVolumeWeeks([...early, ...late], TODAY);
    expect(t.setsChangePct).toBe(0);
    expect(t.tonnageChangePct).toBe(20);
    expect(t.recentSets).toBe(9 / 3);
    expect(t.recentTonnageKg).toBe(1800);
    const thin = strengthVolumeWeeks([early[0]!, ...late], TODAY);
    expect(thin.tonnageChangePct).toBeNull();
  });
});
