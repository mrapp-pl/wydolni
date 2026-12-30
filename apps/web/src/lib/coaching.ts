"use client";

import { useEffect, useState } from "react";
import { isStrengthOn } from "@wydolni/core/app-modules";
import { accountFact } from "@wydolni/data/account-fact";
import { hasActiveAthletes } from "@wydolni/data/coach-athletes";
import { hasCoach, hasPlanCoach, hasProgramFromCoach } from "@wydolni/data/coach-program";
import { useModules } from "./modules";
import { browserClient } from "./supabase/client";

// Facts about a coach link that shape the panel without switching a module on: the signed-in user coaches someone
// ("Podopieczni"), a coach wrote them a strength plan ("Siłownia"), a coach may write their plan. One small query each per signed-in account
// (cached by accountFact, shared with the phone); the answer is only a menu hint — what anyone may read is decided by RLS.

const coachesAnyone = accountFact(browserClient, hasActiveAthletes);
const programFromCoach = accountFact(browserClient, hasProgramFromCoach);
const planCoach = accountFact(browserClient, hasPlanCoach);
const anyCoach = accountFact(browserClient, hasCoach);

/** null = not answered yet. */
function useFactOrPending(check: () => Promise<boolean>): boolean | null {
  const [on, setOn] = useState<boolean | null>(null);
  useEffect(() => {
    let alive = true;
    void check().then(
      (result) => {
        if (alive) setOn(result);
      },
      () => {
        if (alive) setOn(false);
      },
    );
    return () => {
      alive = false;
    };
  }, [check]);
  return on;
}

const useFact = (check: () => Promise<boolean>): boolean => useFactOrPending(check) === true;

/** Like `useCoachesAnyone`, but null until the answer is known: for a screen that must not swap its content under the user. */
export function useCoachesAnyoneOrPending(): boolean | null {
  return useFactOrPending(coachesAnyone);
}

/** True when the signed-in account has at least one active link as coach (false without an account). */
export function useCoachesAnyone(): boolean {
  return useFact(coachesAnyone);
}

/** Like `useHasCoach`, but null until the answer is known: for a card that must not flash in front of a coached athlete. */
export function useHasCoachOrPending(): boolean | null {
  return useFactOrPending(anyCoach);
}

/** True when a coach wrote this account a strength plan that is not archived (false without an account). */
export function useProgramFromCoach(): boolean {
  return useFact(programFromCoach);
}

/** True when an active coach may write this account's running plan (false without an account). */
export function usePlanCoach(): boolean {
  return useFact(planCoach);
}

/** True when someone coaches this account (at least one active link as athlete; false without an account). */
export function useHasCoach(): boolean {
  return useFact(anyCoach);
}

/** Is strength training part of this user's app: the module they chose, or a plan their coach wrote for them? */
export function useStrengthOn(): boolean {
  return isStrengthOn(useModules(), useProgramFromCoach());
}
