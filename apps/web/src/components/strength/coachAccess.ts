"use client";

import type { StrengthExerciseLog } from "@wydolni/core/strength";
import { createCoachStrengthRepo, listStrengthAthletes, type StrengthAthleteLink } from "@wydolni/data/strength-coach";
import { browserClient } from "@/lib/supabase/client";
import type { ExecutionSource } from "./StrengthExecution";
import type { EditorScope, EditorSource } from "./editorSource";
import { strengthRepo } from "./data";

export type CoachAthletesState =
  | { kind: "none" } // no account / signed out: nothing to show
  | { kind: "ok"; athletes: StrengthAthleteLink[] }
  | { kind: "error" };

/** Active strength links of the signed-in coach. Never throws; "no access" is an empty list. */
export async function loadCoachAthletes(): Promise<CoachAthletesState> {
  const client = browserClient();
  if (!client) return { kind: "none" };
  const { data } = await client.auth.getUser();
  const coachId = data.user?.id;
  if (!coachId) return { kind: "none" };
  const res = await listStrengthAthletes(client, coachId);
  if (res.ok) return { kind: "ok", athletes: res.data };
  return res.reason === "no_access" ? { kind: "ok", athletes: [] } : { kind: "error" };
}

/** Execution source for one linked athlete: reads their plan and writes only the coach's reply. */
export async function coachExecutionSource(athleteId: string): Promise<ExecutionSource | null> {
  const client = browserClient();
  if (!client) return null;
  const { data } = await client.auth.getUser();
  const coachId = data.user?.id;
  if (!coachId) return null;
  const repo = createCoachStrengthRepo(client, athleteId, coachId);
  return {
    async listPrograms() {
      const res = await repo.listPrograms();
      if (!res.ok) throw new Error(res.reason);
      return res.data;
    },
    async load(id) {
      const res = await repo.load(id);
      if (!res.ok) throw new Error(res.reason);
      return res.data;
    },
    async reply(_prescriptionId, exerciseLogId, text) {
      return (await repo.setCoachReply(exerciseLogId, text)).ok;
    },
  };
}

/** Turns a refusal (no link, revoked, read-only) into an exception the editor shows as a message. */
function must<T>(res: { ok: true; data: T } | { ok: false; reason: string }): T {
  if (!res.ok) throw new Error(res.reason);
  return res.data;
}

/**
 * Plan editor scope for one linked athlete: writes go to the athlete's account through the coach repo (RLS decides;
 * `strength_write` needed). The coach's exercise library stays on the coach's device; the athlete's history is not read.
 */
export async function coachEditorScope(athleteId: string): Promise<EditorScope | null> {
  const client = browserClient();
  if (!client) return null;
  const { data } = await client.auth.getUser();
  const coachId = data.user?.id;
  if (!coachId) return null;
  const repo = createCoachStrengthRepo(client, athleteId, coachId);
  const source: EditorSource = {
    listPrograms: async () => must(await repo.listPrograms()),
    load: async (id) => must(await repo.load(id)),
    history: async () => [],
    library: () => strengthRepo().library(),
    createProgram: async (input) => must(await repo.createProgram(input)),
    updateProgram: async (id, patch) => must(await repo.updateProgram(id, patch)),
    addSession: async (programId, week, label) => must(await repo.addSession(programId, week, label)),
    updateSession: async (id, patch) => must(await repo.updateSession(id, patch)),
    removeSession: async (id) => void must(await repo.removeSession(id)),
    copySession: async (id, label) => must(await repo.copySession(id, label)),
    copyWeek: async (programId, from, to, progression) => must(await repo.copyWeek(programId, from, to, progression)),
    addPrescription: async (sessionId, input) => must(await repo.addPrescription(sessionId, input)),
    updatePrescription: async (id, patch) => must(await repo.updatePrescription(id, patch)),
    removePrescription: async (id) => void must(await repo.removePrescription(id)),
    reorder: async (sessionId, ids) => void must(await repo.reorder(sessionId, ids)),
    addAccessory: async (programId, week, line) => must(await repo.addAccessory(programId, week, line)),
  };
  return { source, athleteId };
}

/** Does the signed-in coach have `strength_write` on this athlete? (false for a read-only link or no link) */
export async function canEditAthletePlan(athleteId: string): Promise<boolean> {
  const state = await loadCoachAthletes();
  return state.kind === "ok" && state.athletes.some((a) => a.athleteId === athleteId && a.canEditPlan);
}

/**
 * Every exercise log in the plan sessions of one linked athlete (all programs), for the "new notes" badge on the list.
 * Null when the plan cannot be read (no link, revoked, offline): the list then shows no badge rather than a wrong zero.
 */
export async function loadAthleteLogs(athleteId: string): Promise<StrengthExerciseLog[] | null> {
  const source = await coachExecutionSource(athleteId);
  if (!source) return null;
  try {
    const programs = await source.listPrograms();
    const loaded = await Promise.all(programs.map((p) => source.load(p.id)));
    return loaded.flatMap((l) => (l ? l.sessions.flatMap((s) => s.items.flatMap((i) => (i.log ? [i.log] : []))) : []));
  } catch {
    return null;
  }
}
