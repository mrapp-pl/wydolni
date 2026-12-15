"use client";

import { createCoachStrengthRepo, listStrengthAthletes, type StrengthAthleteLink } from "@wydolni/data/strength-coach";
import { browserClient } from "@/lib/supabase/client";
import type { ExecutionSource } from "./StrengthExecution";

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
