import { describe, expect, it } from "vitest";
import { createCoachStrengthRepo } from "./strength-coach";
import type { WydolniClient } from "./supabase";

const ATHLETE = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const COACH = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const OTHER = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

type Row = Record<string, unknown>;
type Call = { table: string; op: "select" | "insert" | "update" | "delete"; values?: Row; filters: [string, unknown][] };

/** Klient z RLS „trener z zaproszeniem widzi podopiecznego”: `linked` = czy trener ma aktywny link. Zapisuje każde zapytanie. */
function fakeCoachClient(seed: Record<string, Row[]>, opts: { linked?: boolean; denyWrites?: boolean } = {}) {
  const linked = opts.linked ?? true;
  const tables = new Map(Object.entries(seed).map(([k, v]) => [k, v.map((r) => ({ ...r }))]));
  const calls: Call[] = [];
  let seq = 0;
  const rowsOf = (t: string) => tables.get(t) ?? (tables.set(t, []), tables.get(t)!);

  class Query {
    private call: Call;
    private filters: [string, unknown][] = [];
    private ins: [string, unknown[]][] = [];
    private mode: "many" | "single" | "maybe" = "many";
    private win: [number, number] | null = null;
    constructor(private table: string) {
      this.call = { table, op: "select", filters: this.filters };
      calls.push(this.call);
    }
    select() { return this; }
    insert(v: Row) { this.call.op = "insert"; this.call.values = v; return this; }
    update(v: Row) { this.call.op = "update"; this.call.values = v; return this; }
    delete() { this.call.op = "delete"; return this; }
    eq(c: string, v: unknown) { this.filters.push([c, v]); return this; }
    in(c: string, v: unknown[]) { this.ins.push([c, v]); return this; }
    order() { return this; }
    range(a: number, b: number) { this.win = [a, b]; return this; }
    single() { this.mode = "single"; return this; }
    maybeSingle() { this.mode = "maybe"; return this; }
    then(f: (v: unknown) => unknown, r?: (e: unknown) => unknown) {
      return Promise.resolve(this.run()).then(f, r);
    }
    private run() {
      const denied = { data: null, error: { code: "42501", message: "rls" } };
      const matches = (row: Row) =>
        linked && row.athlete_id === ATHLETE &&
        this.filters.every(([c, v]) => row[c] === v) && this.ins.every(([c, v]) => v.includes(row[c]));
      const list = rowsOf(this.table);
      if (this.call.op !== "select" && (opts.denyWrites || !linked)) return denied;
      let found: Row[];
      if (this.call.op === "insert") {
        if (this.call.values!.athlete_id !== ATHLETE) return denied;
        if (this.table === "strength_prescriptions" && this.call.values!.exercise === "") return { data: null, error: { code: "23514", message: "check" } };
        const row = { id: `id-${++seq}`, ...this.call.values! };
        list.push(row);
        found = [row];
      } else if (this.call.op === "update") {
        found = list.filter(matches);
        for (const r of found) Object.assign(r, this.call.values);
      } else if (this.call.op === "delete") {
        found = list.filter(matches);
        for (const r of found) list.splice(list.indexOf(r), 1);
      } else {
        found = list.filter(matches);
        if (this.win) found = found.slice(this.win[0], this.win[1] + 1);
      }
      if (this.mode === "many") return { data: found, error: null };
      if (found.length === 0 && this.mode === "single") return { data: null, error: { code: "PGRST116", message: "no rows" } };
      return { data: found[0] ?? null, error: null };
    }
  }
  const client = { from: (t: string) => new Query(t) } as unknown as WydolniClient;
  return { client, calls, rows: rowsOf };
}

const seed = (): Record<string, Row[]> => ({
  strength_programs: [
    { id: "p1", athlete_id: ATHLETE, author_id: ATHLETE, title: "Siła", starts_on: null, weeks: 4, status: "active", notes: "" },
    { id: "px", athlete_id: OTHER, author_id: OTHER, title: "Cudzy", starts_on: null, weeks: 4, status: "active", notes: "" },
  ],
  strength_sessions: [
    { id: "s1", athlete_id: ATHLETE, program_id: "p1", week: 1, label: "A", position: 1, planned_on: null },
    { id: "s2", athlete_id: ATHLETE, program_id: "p1", week: 1, label: "AKC", position: 2, planned_on: null },
  ],
  strength_prescriptions: [
    { id: "r1", athlete_id: ATHLETE, session_id: "s1", position: 1, exercise: "hip thrust", catalog_key: null, reps_text: "8+8", sets: 3, rir: "rir2", tempo: "2011", rest_text: "(30s)150s", load_text: "40kg", coach_comment: "", video_url: "", optional: false },
  ],
  strength_exercise_logs: [
    { id: "l1", athlete_id: ATHLETE, prescription_id: "r1", status: "done", substitute: "", athlete_note: "ciężko", coach_reply: "", logged_at: "2026-12-14T10:00:00Z" },
  ],
  strength_set_logs: [
    { id: "t1", athlete_id: ATHLETE, exercise_log_id: "l1", set_no: 1, side: "left", reps_done: 8, distance_m: null, load_kg: 40, rir: 2, done: true },
  ],
});

describe("coach strength repo", () => {
  it("loads the athlete's program with logs, and every query is filtered by athlete_id", async () => {
    const { client, calls } = fakeCoachClient(seed());
    const repo = createCoachStrengthRepo(client, ATHLETE, COACH);

    const listed = await repo.listPrograms();
    expect(listed).toMatchObject({ ok: true, data: [{ id: "p1", athleteId: ATHLETE }] });

    const loaded = await repo.load("p1");
    if (!loaded.ok) throw new Error("expected access");
    expect(loaded.data.sessions).toHaveLength(1);
    expect(loaded.data.accessory).toHaveLength(1);
    expect(loaded.data.sessions[0]!.items[0]!.log).toMatchObject({ athleteNote: "ciężko", sets: [{ loadKg: 40, side: "left" }] });

    expect(calls.length).toBeGreaterThan(2);
    for (const c of calls) expect(c.filters).toContainEqual(["athlete_id", ATHLETE]);
  });

  it("never sends an update to a log with any column other than coach_reply", async () => {
    const { client, calls, rows } = fakeCoachClient(seed());
    const repo = createCoachStrengthRepo(client, ATHLETE, COACH);

    const res = await repo.setCoachReply("l1", "Dobra robota, +2,5 kg");
    expect(res.ok).toBe(true);
    const logWrites = calls.filter((c) => c.op !== "select" && (c.table === "strength_exercise_logs" || c.table === "strength_set_logs"));
    expect(logWrites).toHaveLength(1);
    expect(Object.keys(logWrites[0]!.values!)).toEqual(["coach_reply"]);
    expect(rows("strength_exercise_logs")[0]).toMatchObject({ coach_reply: "Dobra robota, +2,5 kg", athlete_note: "ciężko", status: "done" });
    // jedyne zapisy w całej sesji: ten jeden update (brak insertów/delete w dziennikach i seriach)
    expect(calls.filter((c) => c.op !== "select" && c.table === "strength_set_logs")).toHaveLength(0);
  });

  it("writes plan rows for the athlete, with the coach as author, and cannot change owner columns", async () => {
    const { client, calls, rows } = fakeCoachClient(seed());
    const repo = createCoachStrengthRepo(client, ATHLETE, COACH);

    const program = await repo.createProgram({ title: " Plan od trenera ", weeks: 6 });
    expect(program).toMatchObject({ ok: true, data: { athlete_id: ATHLETE, author_id: COACH, title: "Plan od trenera", weeks: 6, status: "draft" } });

    const session = await repo.addSession("p1", 1, "B");
    expect(session).toMatchObject({ ok: true, data: { athlete_id: ATHLETE, position: 3, label: "B" } });
    const prescription = await repo.addPrescription("s1", { exercise: "pallof press", reps_text: "12", sets: 2, video_url: "http://example.com/v" });
    expect(prescription).toMatchObject({ ok: true, data: { athlete_id: ATHLETE, position: 2, video_url: "https://example.com/v" } });

    await repo.updatePrescription("r1", { load_text: "42.5kg", athlete_id: OTHER, session_id: "zzz" } as never);
    expect(rows("strength_prescriptions")[0]).toMatchObject({ load_text: "42.5kg", athlete_id: ATHLETE, session_id: "s1" });
    const update = calls.find((c) => c.op === "update")!;
    expect(Object.keys(update.values!)).toEqual(["load_text"]);

    for (const c of calls.filter((c) => c.op !== "select")) {
      if (c.op === "insert") expect(c.values!.athlete_id).toBe(ATHLETE);
      else expect(c.filters).toContainEqual(["athlete_id", ATHLETE]);
    }
    expect(calls.some((c) => (c.table as string) === "activities")).toBe(false);
  });

  it("returns no_access (not an exception) when the coach has no link or the link is revoked", async () => {
    const { client } = fakeCoachClient(seed(), { linked: false });
    const repo = createCoachStrengthRepo(client, ATHLETE, COACH);

    expect(await repo.load("p1")).toEqual({ ok: false, reason: "no_access" });
    expect(await repo.createProgram({ title: "X" })).toEqual({ ok: false, reason: "no_access" });
    expect(await repo.updatePrescription("r1", { load_text: "50kg" })).toEqual({ ok: false, reason: "no_access" });
    expect(await repo.setCoachReply("l1", "hej")).toEqual({ ok: false, reason: "no_access" });
    expect(await repo.removeSession("s1")).toEqual({ ok: false, reason: "no_access" });
    expect(await repo.listPrograms()).toEqual({ ok: true, data: [] });
  });

  it("treats a delete blocked by RLS (exercise already has logs) as no_access", async () => {
    const { client } = fakeCoachClient(seed(), { denyWrites: true });
    const repo = createCoachStrengthRepo(client, ATHLETE, COACH);
    expect(await repo.removePrescription("r1")).toEqual({ ok: false, reason: "no_access" });
  });

  it("does not touch another athlete's rows even with their ids", async () => {
    const { client, rows } = fakeCoachClient(seed());
    const repo = createCoachStrengthRepo(client, ATHLETE, COACH);
    expect(await repo.load("px")).toEqual({ ok: false, reason: "no_access" });
    expect(await repo.updateProgram("px", { title: "Przejęty" })).toEqual({ ok: false, reason: "no_access" });
    expect(rows("strength_programs").find((p) => p.id === "px")).toMatchObject({ title: "Cudzy" });
  });

  it("copies a week with progression computed in core, without the athlete's logs", async () => {
    const { client, rows } = fakeCoachClient(seed());
    const repo = createCoachStrengthRepo(client, ATHLETE, COACH);
    const res = await repo.copyWeek("p1", 1, 2, { addReps: 1, addKg: 2.5 });
    expect(res.ok && res.data.map((s) => [s.week, s.label])).toEqual([[2, "A"], [2, "AKC"]]);
    const copy = rows("strength_prescriptions").find((r) => r.session_id !== "s1")!;
    expect(copy).toMatchObject({ athlete_id: ATHLETE, exercise: "hip thrust", reps_text: "9+9", load_text: "42,5kg", tempo: "2011", rest_text: "(30s)150s" });
    expect(rows("strength_exercise_logs")).toHaveLength(1);
  });

  it("copies a session in the same week and reorders exercises (position only)", async () => {
    const { client, calls, rows } = fakeCoachClient(seed());
    const repo = createCoachStrengthRepo(client, ATHLETE, COACH);
    const copy = await repo.copySession("s1", "B");
    expect(copy).toMatchObject({ ok: true, data: { week: 1, label: "B", athlete_id: ATHLETE } });
    const sessionId = copy.ok ? copy.data.id : "";
    await repo.addPrescription(sessionId, { exercise: "pallof press" });
    const ids = rows("strength_prescriptions").filter((r) => r.session_id === sessionId).map((r) => r.id as string);
    expect(await repo.reorder(sessionId, [...ids].reverse())).toEqual({ ok: true, data: true });
    expect(rows("strength_prescriptions").filter((r) => r.session_id === sessionId).map((r) => [r.exercise, r.position])).toEqual([["hip thrust", 2], ["pallof press", 1]]);
    for (const c of calls.filter((c) => c.op === "update")) expect(Object.keys(c.values!)).toEqual(["position"]);
  });

  it("adds an accessory line to the week block and returns no_access without a link", async () => {
    const { client, rows } = fakeCoachClient(seed());
    const repo = createCoachStrengthRepo(client, ATHLETE, COACH);
    const res = await repo.addAccessory("p1", 1, "clamshells 3x12 na stronę");
    expect(res).toMatchObject({ ok: true, data: { session_id: "s2", sets: 3 } });
    expect(rows("strength_sessions")).toHaveLength(2);
    const denied = createCoachStrengthRepo(fakeCoachClient(seed(), { linked: false }).client, ATHLETE, COACH);
    expect(await denied.copyWeek("p1", 1, 2)).toEqual({ ok: true, data: [] }); // RLS hides the rows: nothing to copy, nothing written
    expect(await denied.copySession("s1", "B")).toEqual({ ok: false, reason: "no_access" });
  });

  it("a new row without a name is saved in the athlete's plan and read back as empty", async () => {
    const { client } = fakeCoachClient({
      strength_programs: [{ id: "p1", athlete_id: ATHLETE, author_id: COACH, title: "Siła", weeks: 1, status: "draft", notes: "", starts_on: null }],
      strength_sessions: [{ id: "s1", athlete_id: ATHLETE, program_id: "p1", week: 1, label: "A", position: 1, planned_on: null }],
    });
    const repo = createCoachStrengthRepo(client, ATHLETE, COACH);
    expect((await repo.addPrescription("s1", { exercise: "" })).ok).toBe(true);
    const loaded = await repo.load("p1");
    expect(loaded.ok && loaded.data?.sessions[0]?.items[0]?.prescription.exercise).toBe("");
  });
});
