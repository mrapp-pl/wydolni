import { describe, expect, it } from "vitest";
import { parseCoachSheet } from "@wydolni/core/strength-import";
import type { StrengthExportLabels } from "@wydolni/core/strength-export";
import { memoryStore } from "./store";
import { createStrengthRepo } from "./strength";
import { buildStrengthExport } from "./strength-export";
import { readXlsx } from "./xlsx-import";
import { saveImportedProgram } from "./strength-import";

const labels: StrengthExportLabels = {
  status: "Status", done: "Wykonanie", athleteNote: "Notatka sportowca", coachReply: "Odpowiedź trenera",
  statusText: (s) => s, side: (s) => (s === "left" ? "L" : "P"), substitute: (n) => `zamiast: ${n}`, accessoryTitle: (w) => `Akcesoria · tydzień ${w}`,
};

async function seeded() {
  const store = memoryStore();
  let n = 0;
  const repo = createStrengthRepo(store, { newId: () => `id${++n}`, now: () => new Date(Date.UTC(2026, 11, 1, 10, 0, n)) });
  const program = await repo.createProgram({ title: "Siła zimą", weeks: 2 });
  const a = await repo.addSession(program.id, 1, "A");
  const hip = await repo.addPrescription(a.id, { exercise: "hip thrust", reps_text: "8", sets: 3, rir: "rir2", load_text: "40kg", tempo: "2011", rest_text: "150s", coach_comment: "biodra & <kolana>" });
  await repo.addPrescription(a.id, { exercise: "leg press jednonóż", reps_text: "8+8", sets: 2, load_text: "30kg", rest_text: "(30s)150s", video_url: "https://youtu.be/xyz" });
  const b = await repo.addSession(program.id, 2, "B");
  await repo.addPrescription(b.id, { exercise: "martwy ciąg", reps_text: "5", sets: 5, load_text: "80kg" });
  for (const s of [1, 2, 3]) await repo.logSet(hip.id, { set_no: s });
  await repo.setAthleteNote(hip.id, "łatwo");
  return { store, repo, program };
}

describe("buildStrengthExport", () => {
  it("writes an .xlsx that the importer reads back into the same program", async () => {
    const { repo, program } = await seeded();
    const loaded = await repo.load(program.id);
    const file = buildStrengthExport(loaded!, labels);
    expect(file?.fileName).toBe("silownia-sila-zima.xlsx");
    const [sheet] = await readXlsx(file!.bytes);
    expect(sheet?.grid[0]?.[0]).toBe("Siła zimą");
    expect(sheet?.grid.some((r) => r.includes("łatwo"))).toBe(true);
    const draft = parseCoachSheet(sheet!.grid, sheet!.comments);
    expect(draft.issues).toEqual([]);
    expect(draft.sessions.map((s) => [s.week, s.label, s.exercises.map((e) => e.exercise)])).toEqual([
      [1, "A", ["hip thrust", "leg press jednonóż"]],
      [2, "B", ["martwy ciąg"]],
    ]);
    expect(draft.sessions[0]?.exercises[0]).toMatchObject({ coachComment: "biodra & <kolana>", sets: 3, rir: "rir2", restText: "150s" });
    expect(draft.sessions[0]?.exercises[1]).toMatchObject({ restText: "(30s)150s", videoUrl: "https://youtu.be/xyz" });

    // and saving the draft gives an equivalent program
    const id = await saveImportedProgram(repo, "Kopia", draft);
    const copy = await repo.load(id);
    expect(copy?.sessions.flatMap((s) => s.items.map((i) => [i.prescription.exercise, i.prescription.repsText, i.prescription.loadText]))).toEqual([
      ["hip thrust", "8", "40kg"], ["leg press jednonóż", "8+8", "30kg"], ["martwy ciąg", "5", "80kg"],
    ]);
  });

  it("returns null for a program without exercises", async () => {
    const store = memoryStore();
    const repo = createStrengthRepo(store);
    const program = await repo.createProgram({ title: "Pusty" });
    expect(buildStrengthExport((await repo.load(program.id))!, labels)).toBeNull();
  });
});
