"use client";

import { useEffect, useState } from "react";
import { isModuleOn } from "@wydolni/core/app-modules";
import { hasActiveAthletes } from "@wydolni/data/coach-athletes";
import { hasPlanCoach, hasProgramFromCoach } from "@wydolni/data/coach-program";
import type { WydolniClient } from "@wydolni/data/supabase";
import { useModules } from "./modules";
import { browserClient } from "./supabase/client";

// Facts about a coach link that shape the panel without switching a module on: the signed-in user coaches someone
// ("Podopieczni"), a coach wrote them a strength plan ("Siłownia"), a coach may write their plan. One small query each per signed-in account
// (cached for the page's lifetime); the answer is only a menu hint — what anyone may read is decided by RLS.

type Ask = (client: WydolniClient, userId: string) => Promise<boolean>;

/** Asks once per account; false without an account and when the question fails. */
function accountFact(ask: Ask): () => Promise<boolean> {
  let cached: { userId: string; result: Promise<boolean> } | null = null;
  return async () => {
    const client = browserClient();
    if (!client) return false;
    const { data } = await client.auth.getSession();
    const userId = data.session?.user.id;
    if (!userId) return false;
    if (cached?.userId !== userId) cached = { userId, result: ask(client, userId).catch(() => false) };
    return cached.result;
  };
}

const coachesAnyone = accountFact(hasActiveAthletes);
const programFromCoach = accountFact(hasProgramFromCoach);
const planCoach = accountFact(hasPlanCoach);

function useFact(check: () => Promise<boolean>): boolean {
  const [on, setOn] = useState(false);
  useEffect(() => {
    let alive = true;
    void check().then(
      (result) => {
        if (alive) setOn(result);
      },
      () => undefined,
    );
    return () => {
      alive = false;
    };
  }, [check]);
  return on;
}

/** True when the signed-in account has at least one active link as coach (false without an account). */
export function useCoachesAnyone(): boolean {
  return useFact(coachesAnyone);
}

/** True when a coach wrote this account a strength plan that is not archived (false without an account). */
export function useProgramFromCoach(): boolean {
  return useFact(programFromCoach);
}

/** True when an active coach may write this account's running plan (false without an account). */
export function usePlanCoach(): boolean {
  return useFact(planCoach);
}

/** Is strength training part of this user's app: the module they chose, or a plan their coach wrote for them? */
export function useStrengthOn(): boolean {
  const chosen = isModuleOn(useModules(), "strength");
  const fromCoach = useProgramFromCoach();
  return chosen || fromCoach;
}
