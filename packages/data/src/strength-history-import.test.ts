import { describe, expect, it } from "vitest";
import { lastTime } from "@wydolni/core/strength";
import { parseStrengthHistoryCsv } from "@wydolni/core/strength-history-csv";
import { memoryStore, type KeyValueStore } from "./store";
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

  it("an earlier export imported second moves the start back and keeps the weeks in date order", async () => {
    const repo = createStrengthRepo(memoryStore());
    const later = parseStrengthHistoryCsv(CSV);
    const earlier = parseStrengthHistoryCsv(
      ["Date;Workout Name;Exercise Name;Set Order;Weight;Reps;RPE", "2026-10-20 18:00:00;Nogi;Squat (Barbell);1;95;5;8"].join("\n"),
    );
    if (!later.ok || !earlier.ok) throw new Error("fixture");
    await repo.importHistory("Historia (import)", later.value.sessions);
    expect(await repo.importHistory("Historia (import)", earlier.value.sessions)).toEqual({ added: 1, skipped: 0 });

    const [row] = await repo.programs.list();
    expect(row).toMatchObject({ starts_on: "2026-10-20", weeks: 4 });
    const loaded = await repo.load(row!.id);
    expect(loaded?.sessions.map((s) => [s.session.week, s.session.plannedOn])).toEqual([
      [1, "2026-10-20"],
      [3, "2026-11-02"],
      [4, "2026-11-09"],
    ]);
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

  it("a second import finishes one that stopped halfway (e.g. full storage) instead of reporting it as done", async () => {
    const inner = memoryStore();
    let writesLeft = Number.POSITIVE_INFINITY;
    const flaky: KeyValueStore = {
      getItem: (k) => inner.getItem(k),
      removeItem: (k) => inner.removeItem(k),
      async setItem(k, v) {
        if (writesLeft-- <= 0) throw new Error("quota");
        await inner.setItem(k, v);
      },
    };
    let n = 0;
    const repo = createStrengthRepo(flaky, { newId: () => `id${++n}` });
    const parsed = parseStrengthHistoryCsv(CSV);
    if (!parsed.ok) throw new Error("fixture");

    writesLeft = 4; // program, session, prescription, log — the sets of the first exercise fail
    await expect(repo.importHistory("Historia (import)", parsed.value.sessions)).rejects.toThrow("quota");

    writesLeft = Number.POSITIVE_INFINITY;
    expect(await repo.importHistory("Historia (import)", parsed.value.sessions)).toEqual({ added: 2, skipped: 0 });
    const [row] = await repo.programs.list();
    const loaded = await repo.load(row!.id);
    expect(loaded?.sessions).toHaveLength(2);
    expect(loaded!.sessions[0]!.items[0]!.log?.sets.map((x) => [x.setNo, x.loadKg])).toEqual([[1, 100], [2, 105]]);
    expect(loaded!.sessions[1]!.items.map((i) => i.log?.sets.length)).toEqual([1, 1]);

    // Everything is there now: a third import writes nothing.
    expect(await repo.importHistory("Historia (import)", parsed.value.sessions)).toEqual({ added: 0, skipped: 2 });
  });
});
