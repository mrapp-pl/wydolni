import { describe, expect, it } from "vitest";
import { LOCAL_USER_ID } from "./index";
import { migrateDeviceToAccount, pendingMigration } from "./migrate";
import { memoryStore } from "./store";
import { withRemote } from "./remote";
import { createStrengthRepo } from "./strength";
import { dbVideoUrl, strengthRowForDb } from "./strength-db";
import { supabaseBackend, supabaseRemote } from "./supabase";
import { fakeSupabase, seedProfile } from "./testing/fake-supabase";

const ME = "11111111-1111-4111-8111-111111111111";
const OTHER = "22222222-2222-4222-8222-222222222222";

async function deviceWithProgram() {
  const store = memoryStore();
  const repo = createStrengthRepo(store);
  const program = await repo.createProgram({ title: "Siła", weeks: 4 });
  const a = await repo.addSession(program.id, 1, "A");
  const hip = await repo.addPrescription(a.id, {
    exercise: "hip thrust", reps_text: "8+8", sets: 3, rir: "rir2", tempo: "2011", rest_text: "(30s)150s", load_text: "40kg",
    video_url: "http://example.com/v",
  });
  await repo.logSet(hip.id, { set_no: 1, side: "left", load_kg: 40.5, reps_done: 8 });
  await repo.setAthleteNote(hip.id, "ciężko");
  await repo.importLibrary([{ name: "Martwy ciąg", videoUrl: "http://example.com/m", group: "Nogi", catalogKey: null }]);
  return { store, repo, program, hip };
}

describe("strength on the account (Supabase)", () => {
  it("moves the whole tree from the device with remapped parent ids and the account as owner", async () => {
    const { store } = await deviceWithProgram();
    const fake = fakeSupabase({ userId: ME });
    seedProfile(fake, ME);
    const backend = supabaseBackend(fake.client, ME);

    const pending = await pendingMigration(store, backend);
    expect(pending.counts).toMatchObject({ strength_programs: 1, strength_sessions: 1, strength_prescriptions: 1, strength_exercise_logs: 1, strength_set_logs: 1 });
    expect(pending.counts.strength_library).toBe(1);

    await migrateDeviceToAccount(store, backend);

    const [program] = fake.rows("strength_programs");
    const [session] = fake.rows("strength_sessions");
    const [prescription] = fake.rows("strength_prescriptions");
    const [log] = fake.rows("strength_exercise_logs");
    const [set] = fake.rows("strength_set_logs");
    expect(program).toMatchObject({ athlete_id: ME, author_id: ME, title: "Siła" });
    expect(session).toMatchObject({ athlete_id: ME, program_id: program!.id });
    expect(prescription).toMatchObject({ athlete_id: ME, session_id: session!.id, reps_text: "8+8", video_url: "https://example.com/v" });
    expect(log).toMatchObject({ athlete_id: ME, prescription_id: prescription!.id, athlete_note: "ciężko" });
    expect(set).toMatchObject({ athlete_id: ME, exercise_log_id: log!.id, side: "left", load_kg: 40.5 });

    // biblioteka ćwiczeń też przechodzi na konto (link podniesiony do https), urządzenie jest puste
    expect(fake.rows("strength_library")).toMatchObject([{ owner_id: ME, name: "Martwy ciąg", video_url: "https://example.com/m", group_name: "Nogi" }]);
    expect(await store.getItem("wydolni:v1:strength_programs")).toBeNull();
    expect(await store.getItem("wydolni:v1:strength_library")).toBeNull();
  });

  it("the same repo reads and writes the account once signed in, and never sees another athlete's rows", async () => {
    const fake = fakeSupabase({ userId: ME });
    fake.rows("strength_programs").push({ id: "foreign", created_at: "2026-12-01T00:00:00Z", athlete_id: OTHER, author_id: OTHER, title: "Cudzy", weeks: 4, status: "active", notes: "" });
    const store = withRemote(memoryStore(), supabaseRemote(fake.client));
    const repo = createStrengthRepo(store);

    const program = await repo.createProgram({ title: "Moja siła" });
    const session = await repo.addSession(program.id, 1, "A");
    const item = await repo.addPrescription(session.id, { exercise: "przysiad", reps_text: "5", sets: 5 });
    await repo.logSet(item.id, { set_no: 1, load_kg: 100 });

    expect((await repo.listPrograms()).map((p) => p.title)).toEqual(["Moja siła"]);
    const loaded = await repo.load(program.id);
    expect(loaded?.program).toMatchObject({ athleteId: LOCAL_USER_ID, authorId: LOCAL_USER_ID });
    expect(loaded?.sessions[0]?.items[0]?.log?.sets[0]).toMatchObject({ setNo: 1, loadKg: 100, done: true });
    expect(fake.rows("strength_programs").find((r) => r.title === "Moja siła")).toMatchObject({ athlete_id: ME });
  });

  it("a new row without a name can be saved, read as empty, copied and named later", async () => {
    const fake = fakeSupabase({ userId: ME });
    const repo = createStrengthRepo(withRemote(memoryStore(), supabaseRemote(fake.client)));
    const program = await repo.createProgram({ title: "Moja siła" });
    const session = await repo.addSession(program.id, 1, "A");
    const row = await repo.addPrescription(session.id, { exercise: "" });
    await repo.copySession(session.id, "B");
    const names = async () => (await repo.load(program.id))!.sessions.map((s) => s.items.map((i) => i.prescription.exercise));
    expect(await names()).toEqual([[""], [""]]);
    await repo.updatePrescription(row.id, { exercise: "przysiad" });
    expect(await names()).toEqual([["przysiad"], [""]]);
    await repo.updatePrescription(row.id, { exercise: "" });
    expect(await names()).toEqual([[""], [""]]);
  });

  it("a row without a name on the device does not stop the move to an account", async () => {
    const { store, repo, hip } = await deviceWithProgram();
    await repo.addPrescription((await repo.prescriptions.get(hip.id))!.session_id, { exercise: "" });
    const fake = fakeSupabase({ userId: ME });
    seedProfile(fake, ME);
    await migrateDeviceToAccount(store, supabaseBackend(fake.client, ME));
    expect(fake.rows("strength_prescriptions")).toHaveLength(2);
    expect(fake.rows("strength_set_logs")).toHaveLength(1);
  });

  it("a program whose author account was deleted (author_id null) still loads", async () => {
    const fake = fakeSupabase({ userId: ME });
    fake.rows("strength_programs").push({ id: "p1", created_at: "2026-12-01T00:00:00Z", athlete_id: ME, author_id: null, title: "Od trenera", weeks: 4, status: "active", notes: "" });
    const repo = createStrengthRepo(withRemote(memoryStore(), supabaseRemote(fake.client)));
    expect((await repo.listPrograms())[0]).toMatchObject({ title: "Od trenera", authorId: null });
  });
});

describe("strengthRowForDb", () => {
  it("whole-number columns get whole numbers: one RIR 1.5 must not stop the move of the whole device", () => {
    expect(strengthRowForDb("strength_set_logs", { rir: 1.5, reps_done: 8.4, load_kg: 62.5, distance_m: 40.5 })).toEqual({ rir: 2, reps_done: 8, load_kg: 62.5, distance_m: 40.5 });
  });
  it("clips texts and numbers to the column limits and leaves the rest alone", () => {
    const out = strengthRowForDb("strength_prescriptions", {
      exercise: "x".repeat(200), reps_text: "8+8", sets: 99, position: -1, load_text: "2x8kg", extra: 1,
    });
    expect((out.exercise as string).length).toBe(120);
    expect(out).toMatchObject({ reps_text: "8+8", sets: null, position: 0, load_text: "2x8kg", extra: 1 });
    expect(strengthRowForDb("strength_programs", { weeks: 80 }).weeks).toBe(52);
    expect(strengthRowForDb("strength_set_logs", { rir: 12, load_kg: 30, reps_done: null })).toMatchObject({ rir: 10, load_kg: 30, reps_done: null });
  });

  it("a patch only touches the fields it carries", () => {
    expect(strengthRowForDb("strength_prescriptions", { reps_text: "10" })).toEqual({ reps_text: "10" });
  });

  it("accepts only https links (http is upgraded, anything else is dropped)", () => {
    expect(dbVideoUrl("https://youtu.be/a")).toBe("https://youtu.be/a");
    expect(dbVideoUrl("http://youtu.be/a")).toBe("https://youtu.be/a");
    expect(dbVideoUrl("javascript:alert(1)")).toBe("");
    expect(dbVideoUrl("")).toBe("");
    expect(dbVideoUrl(`https://a.pl/${"x".repeat(500)}`)).toBe("");
  });
});
