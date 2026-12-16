import { describe, expect, it } from "vitest";
import { lastTime } from "@wydolni/core/strength";
import { parseStrengthHistoryCsv } from "@wydolni/core/strength-history-csv";
import { memoryStore } from "./store";
import { createStrengthRepo } from "./strength";

const CSV = [
  "Date;Workout Name;Exercise Name;Set Order;Weight;Reps;RPE",
  "2026-11-02 18:00:00;Nogi;Squat (Barbell);1;100;5;8",
  "2026-11-02 18:00:00;Nogi;Squat (Barbell);2;105;5;9",
  "2026-11-09 18:00:00;Nogi;Squat (Barbell);1;110;5;8",
  "2026-11-09 18:00:00;Nogi;Pull Up;1;0;8;",
].join("\n");

describe("importHistory (#2177)", () => {
  it("saves sessions, prescriptions and logged sets with the file's dates; a second import adds nothing", async () => {
    const store = memoryStore();
    let n = 0;
    const repo = createStrengthRepo(store, { newId: () => `id${++n}` });
    const parsed = parseStrengthHistoryCsv(CSV);
    if (!parsed.ok) throw new Error("fixture");
    expect(await repo.importHistory("Historia (import)", parsed.value.sessions)).toEqual({ added: 2, skipped: 0 });

    expect(await repo.listPrograms()).toEqual([]); // archived: never shown as the current plan
    const [row] = await repo.programs.list();
    expect(row).toMatchObject({ title: "Historia (import)", status: "archived", weeks: 2, starts_on: "2026-11-02" });
    const program = { id: row!.id };
    const loaded = await repo.load(program!.id);
    expect(loaded?.sessions.map((s) => [s.session.week, s.session.label, s.session.plannedOn])).toEqual([
      [1, "Nogi", "2026-11-02"],
      [2, "Nogi", "2026-11-09"],
    ]);
    const squat = loaded!.sessions[0]!.items[0]!;
    expect(squat.prescription).toMatchObject({ exercise: "Squat (Barbell)", catalogKey: "back-squat", repsText: "5", sets: 2, loadText: "105 kg" });
    expect(squat.log).toMatchObject({ status: "done", loggedAt: "2026-11-02T11:00:00.000Z" });
    expect(squat.log?.sets.map((s) => [s.setNo, s.repsDone, s.loadKg, s.rir, s.done])).toEqual([[1, 5, 100, 2, true], [2, 5, 105, 1, true]]);

    // The history feeds "last time" for the next-load suggestion.
    const last = lastTime({ exercise: "Squat (Barbell)", catalogKey: "back-squat" }, await repo.history());
    expect(last).toMatchObject({ loadKg: 110, reps: 5 });

    expect(await repo.importHistory("Historia (import)", parsed.value.sessions)).toEqual({ added: 0, skipped: 2 });
    expect(await repo.programs.list()).toHaveLength(1);
  });

  it("empty history → nothing written", async () => {
    const repo = createStrengthRepo(memoryStore());
    expect(await repo.importHistory("Historia (import)", [])).toEqual({ added: 0, skipped: 0 });
    expect(await repo.programs.list()).toEqual([]);
  });

  it("an active plan stays the first program shown after importing history", async () => {
    const repo = createStrengthRepo(memoryStore());
    const parsed = parseStrengthHistoryCsv(CSV);
    if (!parsed.ok) throw new Error("fixture");
    await repo.importHistory("Historia (import)", parsed.value.sessions);
    const plan = await repo.createProgram({ title: "Siła zimą", weeks: 4, status: "active" });
    expect((await repo.listPrograms()).map((p) => p.id)).toEqual([plan.id]);
  });
});
