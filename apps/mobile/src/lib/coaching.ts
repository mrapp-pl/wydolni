import { useEffect, useState } from "react";
import { isStrengthOn } from "@wydolni/core/app-modules";
import { accountFact } from "@wydolni/data/account-fact";
import { hasProgramFromCoach } from "@wydolni/data/coach-program";
import { useModules } from "./modules";
import { supabase } from "./supabase";

const programFromCoach = accountFact(() => supabase, hasProgramFromCoach);

/**
 * Is strength part of this user's app: the module they chose, or a plan their coach wrote for them? The same rule and
 * the same question as in the web panel (`apps/web/src/lib/coaching.ts`). `ready` once the answer is certain; until
 * then `on` is false unless the module is chosen, so nothing flashes and disappears.
 */
export function useStrengthOn(): { on: boolean; ready: boolean } {
  const { modules, ready } = useModules();
  const [fromCoach, setFromCoach] = useState<boolean | null>(null);
  useEffect(() => {
    let alive = true;
    programFromCoach().then(
      (yes) => alive && setFromCoach(yes),
      () => alive && setFromCoach(false),
    );
    return () => {
      alive = false;
    };
  }, []);
  const on = isStrengthOn(ready ? modules : null, fromCoach === true);
  return { on, ready: on || (ready && fromCoach !== null) };
}
