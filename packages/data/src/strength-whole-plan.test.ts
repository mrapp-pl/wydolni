import { describe, expect, it } from "vitest";
import { withRemote } from "./remote";
import { memoryStore } from "./store";
import { createStrengthRepo, openingProgramId } from "./strength";
import { saveWholePlan, undoWholePlan, type WholePlan } from "./strength-whole-plan";
import { supabaseRemote } from "./supabase";
import { fakeSupabase } from "./testing/fake-supabase";

const ME = "11111111-1111-4111-8111-111111111111";

const plan: WholePlan = {
  title: "Siła w domu",
  weeks: 2,
  startsOn: "2027-01-04",
  sessions: [1, 2].flatMap((week) =>
    ["A", "B"].map((label) => ({
      week,
      label,
      plannedOn: `2027-01-${String(week * 7 - 3 + (label === "B" ? 3 : 0)).padStart(2, "0")}`,
      items: [
        { exercise: "Przysiad", catalog_key: "bodyweight-squat", reps_text: "10", sets: 2, rir: "rir4", video_url: "https://example.com/v" },
        { exercise: "Deska boczna", reps_text: "8+8", sets: 1, optional: true },
      ],
    })),
  ),
};

/** Lists are sorted by creation time: a clock that moves with every row keeps two quick saves in order. */
function device() {
  let tick = 0;
  return { repo: createStrengthRepo(memoryStore(), { now: () => new Date(Date.UTC(2026, 11, 28, 12, 0, tick++)) }), fake: null };
}
function account() {
  const fake = fakeSupabase({ userId: ME });
  return { repo: createStrengthRepo(withRemote(memoryStore(), supabaseRemote(fake.client))), fake };
}

describe.each([["device", device], ["account", account]] as const)("whole strength plan (%s)", (_, setup) => {
  it("saves sessions with days and exercises in order as an ordinary own plan", async () => {
    const { repo } = setup();
    const old = await repo.createProgram({ title: "Mój plan" });
    const id = await saveWholePlan(repo, plan);
    expect((await repo.listPrograms()).map((p) => [p.title, p.status])).toEqual([["Mój plan", "draft"], ["Siła w domu", "draft"]]);
    const loaded = (await repo.load(id))!;
    expect(loaded.program).toMatchObject({ weeks: 2, startsOn: "2027-01-04" });
    expect(loaded.program.authorId).toBe(loaded.program.athleteId);
    expect(loaded.sessions.map((s) => `${s.session.week}${s.session.label} ${s.session.plannedOn} ${s.session.position}`)).toEqual([
      "1A 2027-01-04 1", "1B 2027-01-07 2", "2A 2027-01-11 1", "2B 2027-01-14 2",
    ]);
    for (const s of loaded.sessions) expect(s.items.map((i) => i.prescription.exercise)).toEqual(["Przysiad", "Deska boczna"]);
    expect(loaded.sessions[0]!.items[0]!.prescription).toMatchObject({ catalogKey: "bodyweight-squat", repsText: "10", sets: 2, rir: "rir4", loadText: "", videoUrl: "https://example.com/v" });
    expect(loaded.sessions[0]!.items[1]!.prescription).toMatchObject({ catalogKey: null, optional: true });
    expect(await repo.load(old.id)).toMatchObject({ program: { title: "Mój plan" } });
  });

  it.each(["sessions", "prescriptions"] as const)("a failure while saving %s leaves nothing behind and is reported", async (step) => {
    const { repo } = setup();
    const refuse = async () => { throw new Error("offline"); };
    const broken = { ...repo, [step]: { ...repo[step], insertMany: refuse } };
    await expect(saveWholePlan(broken, plan)).rejects.toThrow("offline");
    expect(await repo.programs.list()).toEqual([]);
    expect(await repo.sessions.list()).toEqual([]);
    expect(await repo.prescriptions.list()).toEqual([]);
  });

  it("when cleaning up fails too, the half plan is on no list", async () => {
    const { repo } = setup();
    const refuse = async () => { throw new Error("offline"); };
    const broken = { ...repo, prescriptions: { ...repo.prescriptions, insertMany: refuse, removeIn: refuse } };
    await expect(saveWholePlan(broken, plan)).rejects.toThrow("offline");
    expect(await repo.programs.list()).toHaveLength(1);
    expect(await repo.listPrograms()).toEqual([]);
  });

  it("undo removes an untouched plan and only that one", async () => {
    const { repo } = setup();
    const first = await saveWholePlan(repo, { ...plan, title: "Pierwszy" });
    const second = await saveWholePlan(repo, plan);
    expect(await undoWholePlan(repo, second)).toBe("removed");
    expect((await repo.listPrograms()).map((p) => p.id)).toEqual([first]);
    expect(await repo.sessions.list()).toHaveLength(4);
    expect(await repo.prescriptions.list()).toHaveLength(8);
  });

  it("screens open the plan with the nearest session; a plan without days stays first only when nothing is ahead", async () => {
    const { repo } = setup();
    const open = async (today: string) => openingProgramId(repo, await repo.listPrograms(), today);
    expect(await open("2027-01-04")).toBeNull();
    const old = await repo.createProgram({ title: "Bez dat" });
    await repo.addSession(old.id, 1, "A");
    expect(await open("2027-01-04")).toBe(old.id);
    const id = await saveWholePlan(repo, plan);
    expect(await open("2027-01-06")).toBe(id);
    expect(await open("2027-02-01")).toBe(old.id);
  });

  it("undo keeps the whole plan once a set is logged", async () => {
    const { repo } = setup();
    const id = await saveWholePlan(repo, plan);
    const rx = (await repo.load(id))!.sessions[2]!.items[0]!.prescription;
    await repo.logSet(rx.id, { set_no: 1, load_kg: 20, reps_done: 10 });
    expect(await undoWholePlan(repo, id)).toBe("logged");
    expect((await repo.listPrograms()).map((p) => p.id)).toEqual([id]);
    expect((await repo.load(id))!.sessions[2]!.items[0]!.log?.sets).toHaveLength(1);
  });
});

it("the account's own rows only: every row belongs to the signed-in user", async () => {
  const { repo, fake } = account();
  await saveWholePlan(repo, plan);
  for (const table of ["strength_programs", "strength_sessions", "strength_prescriptions"]) {
    expect(fake.rows(table).length).toBeGreaterThan(0);
    expect(fake.rows(table).every((r) => r.athlete_id === ME)).toBe(true);
  }
});
