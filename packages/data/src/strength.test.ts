import { describe, expect, it } from "vitest";
import { comparePlanVsDone, lastTime } from "@wydolni/core/strength";
import { deleteModuleData, exportAllData, LOCAL_COLLECTIONS } from "./account";
import { memoryStore } from "./store";
import { parseExerciseList } from "@wydolni/core/strength-library";
import { createStrengthRepo, isCoachProgram } from "./strength";

async function seeded() {
  const store = memoryStore();
  let n = 0;
  const repo = createStrengthRepo(store, { newId: () => `id${++n}`, now: () => new Date(Date.UTC(2026, 11, 1, 10, 0, n)) });
  const program = await repo.createProgram({ title: " Siła 4 tyg. ", weeks: 4 });
  const a = await repo.addSession(program.id, 1, "A");
  const hip = await repo.addPrescription(a.id, { exercise: "hip thrust", reps_text: "8", sets: 3, rir: "rir2", load_text: "40kg", tempo: "2011", rest_text: "150s" });
  const uni = await repo.addPrescription(a.id, { exercise: "leg press jednonóż", reps_text: "8+8", sets: 2, load_text: "30kg", rest_text: "(30s)150s" });
  return { store, repo, program, a, hip, uni };
}

describe("strength repo (local)", () => {
  it("creates a program tree with positions, trimmed title, defaults", async () => {
    const { repo, program, a, hip, uni } = await seeded();
    expect(program).toMatchObject({ title: "Siła 4 tyg.", status: "draft", weeks: 4 });
    expect([hip.position, uni.position]).toEqual([1, 2]);
    const loaded = await repo.load(program.id);
    expect(loaded?.sessions).toHaveLength(1);
    expect(loaded?.sessions[0]?.items.map((i) => i.prescription.exercise)).toEqual(["hip thrust", "leg press jednonóż"]);
    expect(loaded?.sessions[0]?.items[0]?.log).toBeNull();
    expect(a.position).toBe(1);
    expect(await repo.load("missing")).toBeNull();
  });

  it("one tap per set gives 'as planned'; corrections change the comparison", async () => {
    const { repo, program, hip } = await seeded();
    for (const n of [1, 2, 3]) await repo.logSet(hip.id, { set_no: n });
    let item = (await repo.load(program.id))?.sessions[0]?.items[0];
    expect(comparePlanVsDone(item!.prescription, item!.log).status).toBe("as_planned");
    await repo.logSet(hip.id, { set_no: 2, load_kg: 35, reps_done: 6 });
    item = (await repo.load(program.id))?.sessions[0]?.items[0];
    expect(item?.log?.sets).toHaveLength(3);
    expect(comparePlanVsDone(item!.prescription, item!.log).differences).toEqual(expect.arrayContaining(["load", "reps"]));
    await repo.unlogSet(hip.id, 3);
    expect((await repo.load(program.id))?.sessions[0]?.items[0]?.log?.sets).toHaveLength(2);
  });

  it("unilateral sets are kept per side; status, note and reply are stored", async () => {
    const { repo, program, uni } = await seeded();
    await repo.logSet(uni.id, { set_no: 1, side: "left" });
    await repo.logSet(uni.id, { set_no: 1, side: "right", reps_done: 7 });
    await repo.setAthleteNote(uni.id, "prawe kolano");
    await repo.setCoachReply(uni.id, "ok, zmniejsz ciężar");
    await repo.setExerciseStatus(uni.id, "substituted", " leg press oburącz ");
    const log = (await repo.load(program.id))?.sessions[0]?.items[1]?.log;
    expect(log?.sets.map((s) => s.side)).toEqual(["left", "right"]);
    expect(log).toMatchObject({ athleteNote: "prawe kolano", coachReply: "ok, zmniejsz ciężar", status: "substituted", substitute: "leg press oburącz" });
    await repo.setExerciseStatus(uni.id, "skipped", "ignored");
    expect((await repo.load(program.id))?.sessions[0]?.items[1]?.log?.substitute).toBe("");
  });

  it("reorders and removes with cascade", async () => {
    const { repo, program, a, hip, uni, store } = await seeded();
    await repo.logSet(hip.id, { set_no: 1 });
    await repo.reorder(a.id, [uni.id, hip.id]);
    expect((await repo.load(program.id))?.sessions[0]?.items.map((i) => i.prescription.exercise)).toEqual(["leg press jednonóż", "hip thrust"]);
    await repo.removePrescription(hip.id);
    expect(await repo.setLogs.exportAll()).toEqual([]);
    expect(await repo.exerciseLogs.exportAll()).toEqual([]);
    await repo.removeProgram(program.id);
    expect(await repo.sessions.exportAll()).toEqual([]);
    expect(await repo.prescriptions.exportAll()).toEqual([]);
    expect(store).toBeDefined();
  });

  it("copies a week with progression and without the athlete's log", async () => {
    const { repo, program, hip } = await seeded();
    await repo.logSet(hip.id, { set_no: 1 });
    const [week2] = await repo.copyWeek(program.id, 1, 2, { addReps: 1, addKg: 2.5 });
    const loaded = await repo.load(program.id);
    const copy = loaded?.sessions.find((s) => s.session.id === week2!.id);
    expect(copy?.session).toMatchObject({ week: 2, label: "A" });
    expect(copy?.items.map((i) => [i.prescription.repsText, i.prescription.loadText, i.log])).toEqual([
      ["9", "42,5kg", null],
      ["9+9", "32,5kg", null],
    ]);
  });

  it("history feeds lastTime", async () => {
    const { repo, hip } = await seeded();
    await repo.logSet(hip.id, { set_no: 1, load_kg: 42.5, reps_done: 8 });
    const last = lastTime({ exercise: "Hip thrust", catalogKey: null }, await repo.history());
    expect(last).toMatchObject({ loadKg: 42.5, reps: 8 });
  });

  it("history carries the planned RIR for sets ticked as planned (rir: null)", async () => {
    const { repo, hip } = await seeded();
    await repo.logSet(hip.id, { set_no: 1 });
    const [entry] = await repo.history();
    expect(entry?.plannedRir).toBe(2);
    expect(entry?.log.sets[0]?.rir).toBeNull();
  });

  it("history gives the exercise name without spaces around it", async () => {
    const { repo, hip } = await seeded();
    await repo.updatePrescription(hip.id, { exercise: " Hip thrust " });
    await repo.logSet(hip.id, { set_no: 1 });
    expect((await repo.history())[0]?.exercise).toBe("Hip thrust");
  });

  it("is part of 'my data': export and delete include the collections", async () => {
    const { store, hip, repo } = await seeded();
    await repo.logSet(hip.id, { set_no: 1 });
    expect(LOCAL_COLLECTIONS.filter((c) => c.module === "strength")).toHaveLength(6);
    const exported = await exportAllData(store);
    expect(JSON.stringify(exported)).toContain("hip thrust");
    await deleteModuleData(store, ["strength"]);
    expect(await createStrengthRepo(store).listPrograms()).toEqual([]);
  });

  it("keeps an own exercise library: import merges by name and never wipes a saved link", async () => {
    const { store, repo } = await seeded();
    expect(await repo.importLibrary(parseExerciseList("SL RDL\thttps://youtu.be/a\tTył uda\nCouch Stretch\thttps://youtu.be/b"))).toEqual({ added: 2, updated: 0 });
    expect(await repo.importLibrary(parseExerciseList("sl rdl\nCouch Stretch\thttps://youtu.be/c\nNowe"))).toEqual({ added: 1, updated: 2 });
    const lib = await repo.library();
    expect(lib.map((e) => [e.name, e.videoUrl, e.group, e.catalogKey])).toEqual([
      ["sl rdl", "https://youtu.be/a", "Tył uda", "single-leg-rdl"],
      ["Couch Stretch", "https://youtu.be/c", "", "couch-stretch"],
      ["Nowe", "", "", null],
    ]);
    expect(await repo.importLibrary(parseExerciseList("Nowe"))).toEqual({ added: 0, updated: 0 });
    await repo.removeLibraryEntry(lib[2]!.id);
    expect(await repo.library()).toHaveLength(2);
    expect(JSON.stringify(await exportAllData(store))).toContain("youtu.be/a");
    await repo.clearLibrary();
    expect(await repo.library()).toEqual([]);
  });
});

describe("accessory block (#2025)", () => {
  it("keeps accessory lines out of training sessions, per week, and copies them with the week", async () => {
    const repo = createStrengthRepo(memoryStore());
    const program = await repo.createProgram({ title: "Test", weeks: 1 });
    await repo.addSession(program.id, 1, "A");
    await repo.addAccessory(program.id, 1, "clamshells 3x12 na stronę");
    await repo.addAccessory(program.id, 1, 'deska 2x 80"');
    expect(await repo.addAccessory(program.id, 1, "  ")).toBeNull();
    const loaded = await repo.load(program.id);
    expect(loaded?.sessions.map((s) => s.session.label)).toEqual(["A"]);
    expect(loaded?.accessory).toHaveLength(1);
    const rows = loaded?.accessory[0]?.items.map((i) => i.prescription) ?? [];
    expect(rows.map((r) => [r.exercise, r.sets, r.repsText, r.coachComment])).toEqual([
      ["clamshells", 3, "12", "na stronę"],
      ["deska", 2, '80"', ""],
    ]);
    await repo.copyWeek(program.id, 1, 2);
    const copied = await repo.load(program.id);
    expect(copied?.accessory.map((s) => s.session.week)).toEqual([1, 2]);
    expect(copied?.accessory[1]?.items).toHaveLength(2);
  });

  it("copies one session within its week, without the date", async () => {
    const repo = createStrengthRepo(memoryStore());
    const program = await repo.createProgram({ title: "Test", weeks: 1 });
    const a = await repo.addSession(program.id, 1, "A");
    await repo.updateSession(a.id, { planned_on: "2026-12-14" });
    await repo.addPrescription(a.id, { exercise: "hip thrust", sets: 3, reps_text: "8", load_text: "40kg" });
    const copy = await repo.copySession(a.id, "B");
    expect(copy?.label).toBe("B");
    const loaded = await repo.load(program.id);
    const b = loaded?.sessions.find((x) => x.session.label === "B");
    expect(b?.session.week).toBe(1);
    expect(b?.session.plannedOn).toBeNull();
    expect(b?.items.map((x) => [x.prescription.exercise, x.prescription.sets, x.prescription.loadText])).toEqual([["hip thrust", 3, "40kg"]]);
    expect(await repo.copySession("missing", "C")).toBeNull();
  });
});

describe("isCoachProgram", () => {
  it("is true only for a program written by someone other than the athlete", () => {
    expect(isCoachProgram({ athleteId: "a", authorId: "c" })).toBe(true);
    expect(isCoachProgram({ athleteId: "a", authorId: "a" })).toBe(false);
    expect(isCoachProgram({ athleteId: "a", authorId: null })).toBe(false);
  });
});
