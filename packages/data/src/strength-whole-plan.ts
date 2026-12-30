// A whole strength plan (sessions and exercises) saved in a few bulk writes, and taken back again.
// The plan stays archived — on no list, in no calendar — until its last row is in, so a request that fails half-way
// never leaves half a plan on the screen. Import from "@wydolni/data/strength-whole-plan".
import type { StrengthPrescriptionRow, StrengthProgramRow, createStrengthRepo, PrescriptionInput } from "./strength";
import { LOCAL_USER_ID } from "./index";

type StrengthRepo = ReturnType<typeof createStrengthRepo>;

export interface WholePlanSession {
  week: number;
  /** Unique within its week. */
  label: string;
  plannedOn: string | null;
  items: readonly PrescriptionInput[];
}
export interface WholePlan {
  title: string;
  weeks: number;
  startsOn: string | null;
  sessions: readonly WholePlanSession[];
}

const keyOf = (s: { week: number; label: string }) => `${s.week}/${s.label}`;

const itemRow = (sessionId: string, position: number, p: PrescriptionInput): Omit<StrengthPrescriptionRow, "id" | "created_at" | "updated_at"> => ({
  session_id: sessionId, position, exercise: p.exercise.trim(), catalog_key: p.catalog_key ?? null, reps_text: p.reps_text ?? "", sets: p.sets ?? null,
  rir: p.rir ?? "", tempo: p.tempo ?? "", rest_text: p.rest_text ?? "", load_text: p.load_text ?? "", coach_comment: p.coach_comment ?? "",
  video_url: p.video_url ?? "", optional: p.optional ?? false,
});

/** Deletes a plan nobody has logged anything in. */
async function removeRows(repo: StrengthRepo, programId: string): Promise<void> {
  const ids = (await repo.sessions.listIn("program_id", [programId])).map((s) => s.id);
  await repo.prescriptions.removeIn("session_id", ids);
  await repo.sessions.removeIn("program_id", [programId]);
  await repo.programs.removeIn("id", [programId]);
}

/** Saves the plan as an ordinary own plan and returns its id. On a failure nothing of it stays visible and the error goes on. */
export async function saveWholePlan(repo: StrengthRepo, plan: WholePlan): Promise<string> {
  const program: StrengthProgramRow = await repo.programs.insert({
    athlete_id: LOCAL_USER_ID, author_id: LOCAL_USER_ID, title: plan.title.trim(), starts_on: plan.startsOn, weeks: plan.weeks, status: "archived", notes: "",
  });
  try {
    const inWeek = new Map<number, number>();
    await repo.sessions.insertMany(
      plan.sessions.map((s) => {
        const position = (inWeek.get(s.week) ?? 0) + 1;
        inWeek.set(s.week, position);
        return { program_id: program.id, week: s.week, label: s.label, position, planned_on: s.plannedOn };
      }),
    );
    const ids = new Map((await repo.sessions.listIn("program_id", [program.id])).map((s) => [keyOf(s), s.id]));
    await repo.prescriptions.insertMany(
      plan.sessions.flatMap((s) => {
        const id = ids.get(keyOf(s));
        if (id === undefined) throw new Error("Saved strength session not found");
        return s.items.map((p, i) => itemRow(id, i + 1, p));
      }),
    );
    await repo.programs.update(program.id, { status: "draft" });
    return program.id;
  } catch (error) {
    // The connection may still be down; what cannot be deleted stays archived, so it is never shown.
    await removeRows(repo, program.id).catch(() => undefined);
    throw error;
  }
}

/** Takes a just started plan back. Once anything in it is logged (another tab or device too) it stays as it is: "logged". */
export async function undoWholePlan(repo: StrengthRepo, programId: string): Promise<"removed" | "logged"> {
  const sessions = await repo.sessions.listIn("program_id", [programId]);
  const items = await repo.prescriptions.listIn("session_id", sessions.map((s) => s.id));
  if ((await repo.exerciseLogs.listIn("prescription_id", items.map((p) => p.id))).length > 0) return "logged";
  await repo.programs.update(programId, { status: "archived" });
  await removeRows(repo, programId).catch(() => undefined); // archived already: gone from every list
  return "removed";
}
