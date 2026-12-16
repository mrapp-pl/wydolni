import { describe, expect, it } from "vitest";
import type { StrengthExerciseLog, StrengthPrescription, StrengthSetLog } from "./strength";
import { STRENGTH_CSV_HEADER, strengthCsvHasRows, strengthLogCsv, type StrengthCsvItem } from "./strength-csv";

function rx(over: Partial<StrengthPrescription> = {}): StrengthPrescription {
  return {
    id: "p1", sessionId: "s1", position: 1, exercise: "Hip thrust", catalogKey: null, repsText: "10", sets: 3, rir: "rir2",
    tempo: "2011", restText: "150s", loadText: "40kg", coachComment: "", videoUrl: "", optional: false, ...over,
  };
}
function set(over: Partial<StrengthSetLog> = {}): StrengthSetLog {
  return { id: "x", exerciseLogId: "l1", setNo: 1, side: null, repsDone: null, distanceM: null, loadKg: null, rir: null, done: true, ...over };
}
function log(over: Partial<StrengthExerciseLog> = {}): StrengthExerciseLog {
  return { id: "l1", prescriptionId: "p1", athleteId: "a", status: "done", substitute: "", athleteNote: "", coachReply: "", loggedAt: "2026-12-01T10:00:00Z", sets: [set()], ...over };
}
const item = (over: Partial<StrengthCsvItem> = {}): StrengthCsvItem => ({ programTitle: "Siła zimą", week: 1, sessionLabel: "A", prescription: rx(), log: log(), ...over });
const rows = (csv: string) => csv.replace(/^﻿/, "").split("\r\n").filter(Boolean).slice(1);

describe("strengthLogCsv", () => {
  it("header only (with BOM) when nothing is logged", () => {
    const csv = strengthLogCsv([item({ log: null })]);
    expect(csv.startsWith("﻿")).toBe(true);
    expect(csv.replace(/^﻿/, "").split("\r\n")[0]).toBe(STRENGTH_CSV_HEADER.join(";"));
    expect(strengthCsvHasRows(csv)).toBe(false);
  });

  it("one row per ticked set, 'as planned' filled from the prescription, corrections kept", () => {
    const csv = strengthLogCsv([
      item({ log: log({ sets: [set({ setNo: 2, loadKg: 42.5, repsDone: 8, rir: 1 }), set({ setNo: 1 }), set({ setNo: 3, done: false })], athleteNote: "ciężko", coachReply: "ok" }) }),
    ]);
    expect(rows(csv)).toEqual([
      "2026-12-01;Siła zimą;1;A;Hip thrust;1;;10;40;2;10;40;2;zmienione;;ciężko;ok",
      "2026-12-01;Siła zimą;1;A;Hip thrust;2;;10;40;2;8;42,5;1;zmienione;;ciężko;ok",
    ]);
    expect(strengthCsvHasRows(csv)).toBe(true);
  });

  it("unilateral and distance sets", () => {
    const uni = item({ prescription: rx({ repsText: "8+6", sets: 1, loadText: "2x10kg", rir: "" }), log: log({ sets: [set({ side: "right" }), set({ side: "left" })] }) });
    const carry = item({ sessionLabel: "B", prescription: rx({ id: "p2", exercise: "Spacer farmera", repsText: "20m", sets: 1, loadText: "2x24kg", rir: "" }), log: log({ prescriptionId: "p2", sets: [set({ distanceM: 25 })] }) });
    expect(rows(strengthLogCsv([carry, uni]))).toEqual([
      "2026-12-01;Siła zimą;1;A;Hip thrust;1;L;8;20;;8;20;;zgodnie z planem;;;",
      "2026-12-01;Siła zimą;1;A;Hip thrust;1;P;6;20;;6;20;;zgodnie z planem;;;",
      "2026-12-01;Siła zimą;1;B;Spacer farmera;1;;20 m;48;;25 m;48;;zmienione;;;",
    ]);
  });

  it("skipped, substitute and note-only logs are one row each; text is quoted and formula-safe", () => {
    const csv = strengthLogCsv([
      item({ log: log({ status: "skipped", sets: [set()], athleteNote: "ból; kolano" }) }),
      item({ prescription: rx({ id: "p2", position: 2 }), log: log({ prescriptionId: "p2", status: "substituted", substitute: "=leg press", sets: [] }) }),
      item({ prescription: rx({ id: "p3", position: 3, exercise: 'Wyciskanie "hantle"' }), log: log({ prescriptionId: "p3", sets: [], athleteNote: "linia 1\nlinia 2" }) }),
    ]);
    expect(rows(csv.replace(/"linia 1\r?\nlinia 2"/, '"linia 1|linia 2"'))).toEqual([
      '2026-12-01;Siła zimą;1;A;Hip thrust;;;;;;;;;pominięte;;"ból; kolano";',
      "2026-12-01;Siła zimą;1;A;Hip thrust;;;;;;;;;zamiennik;'=leg press;;",
      '2026-12-01;Siła zimą;1;A;"Wyciskanie ""hantle""";;;;;;;;;;;"linia 1|linia 2";',
    ]);
  });

  it("orders by Warsaw day, then program, week, session, exercise position, set", () => {
    const csv = strengthLogCsv([
      item({ week: 2, log: log({ loggedAt: "2026-12-08T10:00:00Z" }) }),
      // 23:30 UTC on 1 Dec is 2 Dec in Warsaw
      item({ sessionLabel: "B", log: log({ loggedAt: "2026-12-01T23:30:00Z" }) }),
      item({ prescription: rx({ id: "p2", position: 2, exercise: "Przysiad" }), log: log({ prescriptionId: "p2" }) }),
      item(),
    ]);
    expect(rows(csv).map((r) => r.split(";").slice(0, 5).join(" "))).toEqual([
      "2026-12-01 Siła zimą 1 A Hip thrust",
      "2026-12-01 Siła zimą 1 A Przysiad",
      "2026-12-02 Siła zimą 1 B Hip thrust",
      "2026-12-08 Siła zimą 2 A Hip thrust",
    ]);
  });
});
