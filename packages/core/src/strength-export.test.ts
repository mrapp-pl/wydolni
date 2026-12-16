import { describe, expect, it } from "vitest";
import type { StrengthExerciseLog, StrengthPrescription, StrengthSetLog } from "./strength";
import { parseCoachSheet } from "./strength-import";
import {
  commentWithVideo,
  doneSetsText,
  strengthExportFileName,
  strengthProgramGrid,
  type ExportSession,
  type StrengthExportLabels,
} from "./strength-export";

function rx(over: Partial<StrengthPrescription> = {}): StrengthPrescription {
  return {
    id: "p1", sessionId: "s1", position: 1, exercise: "hip thrust", catalogKey: null, repsText: "10", sets: 3, rir: "rir2",
    tempo: "2011", restText: "150s", loadText: "40kg", coachComment: "", videoUrl: "", optional: false, ...over,
  };
}
function set(over: Partial<StrengthSetLog> = {}): StrengthSetLog {
  return { id: "x", exerciseLogId: "l1", setNo: 1, side: null, repsDone: null, distanceM: null, loadKg: null, rir: null, done: true, ...over };
}
function log(sets: StrengthSetLog[], over: Partial<StrengthExerciseLog> = {}): StrengthExerciseLog {
  return { id: "l1", prescriptionId: "p1", athleteId: "a", status: "done", substitute: "", athleteNote: "", coachReply: "", loggedAt: "2026-12-01T10:00:00Z", sets, ...over };
}

const labels: StrengthExportLabels = {
  status: "Status",
  done: "Wykonanie",
  athleteNote: "Notatka sportowca",
  coachReply: "Odpowiedź trenera",
  statusText: (s) => ({ as_planned: "zgodnie z planem", changed: "zmienione", skipped: "pominięte", substituted: "zamiennik" })[s],
  side: (s) => (s === "left" ? "L" : "P"),
  substitute: (name) => `zamiast: ${name}`,
  accessoryTitle: (week) => `Akcesoria · tydzień ${week}`,
};

const text = (rows: (string | number)[][]) => rows.map((r) => r.map(String));

describe("commentWithVideo", () => {
  it("appends the link unless the comment already has it", () => {
    expect(commentWithVideo({ coachComment: "biodra wysoko", videoUrl: "https://youtu.be/x" })).toBe("biodra wysoko https://youtu.be/x");
    expect(commentWithVideo({ coachComment: "zob. https://youtu.be/x", videoUrl: "https://youtu.be/x" })).toBe("zob. https://youtu.be/x");
    expect(commentWithVideo({ coachComment: "", videoUrl: "https://youtu.be/x" })).toBe("https://youtu.be/x");
    expect(commentWithVideo({ coachComment: " ok ", videoUrl: "" })).toBe("ok");
  });
});

describe("doneSetsText", () => {
  it("fills 'as planned' nulls from the prescription", () => {
    expect(doneSetsText(rx(), log([set({ setNo: 1 }), set({ setNo: 2, loadKg: 42.5, repsDone: 8 })]), labels)).toBe("40 kg × 10, 42,5 kg × 8");
  });
  it("skips unticked sets, orders by set number, marks sides", () => {
    const uni = rx({ repsText: "8+8", sets: 2, loadText: "2x8kg" });
    const l = log([
      set({ setNo: 2, side: "right", repsDone: 6 }),
      set({ setNo: 1, side: "right" }),
      set({ setNo: 1, side: "left" }),
      set({ setNo: 2, side: "left", done: false }),
    ]);
    expect(doneSetsText(uni, l, labels)).toBe("L 16 kg × 8, P 16 kg × 8, P 16 kg × 6");
  });
  it("bodyweight and distance", () => {
    expect(doneSetsText(rx({ loadText: "bw", repsText: "12", sets: 2 }), log([set(), set({ setNo: 2 })]), labels)).toBe("12, 12");
    expect(doneSetsText(rx({ loadText: "", repsText: "20m", sets: 1 }), log([set()]), labels)).toBe("20 m");
  });
  it("nothing for skipped or no log; substitute named", () => {
    expect(doneSetsText(rx(), null, labels)).toBe("");
    expect(doneSetsText(rx(), log([], { status: "skipped" }), labels)).toBe("");
    expect(doneSetsText(rx(), log([set({ loadKg: 60 })], { status: "substituted", substitute: "leg press" }), labels)).toBe("zamiast: leg press: 60 kg × 10");
    expect(doneSetsText(rx(), log([], { status: "substituted", substitute: "rower" }), labels)).toBe("zamiast: rower");
  });
});

describe("strengthProgramGrid", () => {
  const sessions: ExportSession[] = [
    {
      week: 2, label: "A",
      items: [{ prescription: rx({ exercise: "przysiad", sets: 4, repsText: "6" , loadText: "60kg" }), log: null }],
    },
    {
      week: 1, label: "B",
      items: [
        { prescription: rx({ id: "p2", exercise: "wiosłowanie", repsText: "8+8", sets: 3, loadText: "2x12kg", coachComment: "łokieć blisko", videoUrl: "https://youtu.be/abc" }), log: null },
      ],
    },
    {
      week: 1, label: "A",
      items: [
        { prescription: rx(), log: log([set({ setNo: 1 }), set({ setNo: 2 }), set({ setNo: 3 })], { athleteNote: "lekko", coachReply: "dodaj 2,5 kg" }) },
        { prescription: rx({ id: "p3", exercise: "  " }), log: null },
        { prescription: rx({ id: "p4", exercise: "deska", repsText: "12", sets: 2, rir: "", tempo: "", restText: "60s", loadText: "" }), log: log([], { status: "skipped" }) },
      ],
    },
  ];
  const accessory: ExportSession[] = [
    { week: 1, label: "AKC", items: [{ prescription: rx({ exercise: "clamshells", sets: 3, repsText: "12", coachComment: "na stronę" }), log: null }] },
  ];

  it("lays out week/session labels, headers, rows and results", () => {
    const grid = strengthProgramGrid(sessions, accessory, labels);
    expect(text(grid.slice(0, 7))).toEqual([
      ["Tydzień 1"],
      ["Trening A"],
      ["Ćwiczenie", "Powtórzenia", "Serie", "RIR", "Tempo", "Przerwa", "Ciężar", "Komentarz", "Status", "Wykonanie", "Notatka sportowca", "Odpowiedź trenera"],
      ["hip thrust", "10", "3", "rir2", "2011", "150s", "40kg", "", "zgodnie z planem", "40 kg × 10, 40 kg × 10, 40 kg × 10", "lekko", "dodaj 2,5 kg"],
      ["deska", "12", "2", "", "", "60s", "", "", "pominięte", "", "", ""],
      [],
      ["Tydzień 1"],
    ]);
    expect(typeof grid[3]?.[2]).toBe("number");
    expect(grid.at(-2)).toEqual(["Akcesoria · tydzień 1"]);
    expect(grid.at(-1)?.[0]).toContain("clamshells");
  });

  it("round-trips through the importer", () => {
    const draft = parseCoachSheet(text(strengthProgramGrid(sessions, accessory, labels)));
    expect(draft.issues).toEqual([]);
    expect(draft.weeks).toBe(2);
    expect(draft.sessions.map((s) => `${s.week}${s.label}`)).toEqual(["1A", "1B", "2A"]);
    const [a1, b1, a2] = draft.sessions;
    expect(a1?.exercises.map((e) => e.exercise)).toEqual(["hip thrust", "deska"]);
    expect(a1?.exercises[0]).toMatchObject({ repsText: "10", sets: 3, rir: "rir2", tempo: "2011", restText: "150s", loadText: "40kg", coachComment: "" });
    expect(b1?.exercises[0]).toMatchObject({ exercise: "wiosłowanie", repsText: "8+8", sets: 3, loadText: "2x12kg", videoUrl: "https://youtu.be/abc", coachComment: "łokieć blisko https://youtu.be/abc" });
    expect(a2?.exercises[0]).toMatchObject({ exercise: "przysiad", sets: 4, repsText: "6", loadText: "60kg" });
    expect(draft.exerciseCount).toBe(4);
  });

  it("empty program gives an empty grid", () => {
    expect(strengthProgramGrid([], [], labels)).toEqual([]);
    expect(strengthProgramGrid([{ week: 1, label: "A", items: [] }], [], labels)).toEqual([]);
  });
});

describe("strengthExportFileName", () => {
  it("makes a safe ASCII name", () => {
    expect(strengthExportFileName("Siłownia – blok zimowy 2026")).toBe("silownia-silownia-blok-zimowy-2026.xlsx");
    expect(strengthExportFileName("  ")).toBe("silownia-plan.xlsx");
    expect(strengthExportFileName("Żółć/../ąę")).toBe("silownia-zolc-ae.xlsx");
  });
});
