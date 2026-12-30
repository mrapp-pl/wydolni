import { useCallback, useState, useSyncExternalStore } from "react";
import { useFocusEffect } from "expo-router";
import { isStrengthOn } from "@wydolni/core/app-modules";
import { accountFact } from "@wydolni/data/account-fact";
import { hasCoach, hasProgramFromCoach } from "@wydolni/data/coach-program";
import { useModules } from "./modules";
import { supabase } from "./supabase";

const programFromCoach = accountFact(() => supabase, hasProgramFromCoach);

// One answer for the whole app (null = not known yet): screens of all tabs stay mounted, so each keeping its own copy
// could show a different calorie target for the same day.
let answer: boolean | null = null;
/** Grows with every account change, so a late answer about the previous account is dropped. */
let account = 0;
const listeners = new Set<() => void>();

function setAnswer(next: boolean | null): void {
  if (next === answer) return;
  answer = next;
  listeners.forEach((listener) => listener());
}

function ask(): void {
  const asked = account;
  programFromCoach().then(
    (yes) => {
      if (asked === account) setAnswer(yes);
    },
    () => {
      if (asked === account && answer === null) setAnswer(false);
    },
  );
}

let userId: string | null | undefined;
supabase?.auth.onAuthStateChange((_event, session) => {
  const next = session?.user.id ?? null;
  if (next === userId) return;
  userId = next;
  account += 1;
  setAnswer(null);
  // Not inside the callback: the auth client holds its lock there, and the question needs the session.
  setTimeout(ask, 0);
});

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};
const current = () => answer;

/**
 * Is strength part of this user's app: the module they chose, or a plan their coach wrote for them? The same rule and
 * the same question as in the web panel (`apps/web/src/lib/coaching.ts`), asked again when a screen gets focus and when
 * the account changes. `ready` once the answer is certain; until then `on` is false unless the module is chosen, so
 * nothing flashes and disappears.
 */
export function useStrengthOn(): { on: boolean; ready: boolean } {
  const { modules, ready } = useModules();
  const fromCoach = useSyncExternalStore(subscribe, current, current);
  useFocusEffect(ask);
  const on = isStrengthOn(ready ? modules : null, fromCoach === true);
  return { on, ready: on || (ready && fromCoach !== null) };
}

const anyCoach = accountFact(() => supabase, hasCoach);

/** Does anyone coach this account? null until known; asked again when a screen gets focus. */
export function useHasCoach(): boolean | null {
  const [coached, setCoached] = useState<boolean | null>(null);
  useFocusEffect(
    useCallback(() => {
      let alive = true;
      anyCoach().then(
        (yes) => alive && setCoached(yes),
        () => alive && setCoached(false),
      );
      return () => {
        alive = false;
      };
    }, []),
  );
  return coached;
}
