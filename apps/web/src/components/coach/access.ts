"use client";

import { useEffect, useMemo, useState } from "react";
import type { KeyValueStore } from "@wydolni/data";
import { athleteStore, listCoachAthletes, type CoachAthleteLink } from "@wydolni/data/coach-athletes";
import type { WydolniClient } from "@wydolni/data/supabase";
import { browserClient } from "@/lib/supabase/client";

export type AthletesState =
  | { kind: "signed-out" } // no account or no session: nothing to show
  | { kind: "ok"; coachId: string; athletes: CoachAthleteLink[] }
  | { kind: "error" };

/** Active links of the signed-in coach (any permission). Never throws; "no access" is an empty list. */
export async function loadAthletes(): Promise<AthletesState> {
  const client = browserClient();
  if (!client) return { kind: "signed-out" };
  const { data } = await client.auth.getSession();
  const coachId = data.session?.user.id;
  if (!coachId) return { kind: "signed-out" };
  const res = await listCoachAthletes(client, coachId);
  if (res.ok) return { kind: "ok", coachId, athletes: res.data };
  return res.reason === "no_access" ? { kind: "ok", coachId, athletes: [] } : { kind: "error" };
}

/** The list, reloadable; null while loading. */
export function useAthletes() {
  const [state, setState] = useState<AthletesState | null>(null);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let alive = true;
    void loadAthletes().then(
      (s) => {
        if (alive) setState(s);
      },
      () => {
        if (alive) setState({ kind: "error" });
      },
    );
    return () => {
      alive = false;
    };
  }, [tick]);
  return {
    state,
    reload: () => {
      setState(null);
      setTick((n) => n + 1);
    },
  };
}

export type AthleteAccess =
  | { kind: "loading" }
  | { kind: "signed-out" }
  | { kind: "no-access" }
  | { kind: "error" }
  | { kind: "ok"; coachId: string; link: CoachAthleteLink; client: WydolniClient; store: KeyValueStore };

/** One linked athlete: the link (what is shared) and a read-only store over their rows. */
export function useAthleteAccess(athleteId: string): { access: AthleteAccess; reload: () => void } {
  const { state, reload } = useAthletes();
  const client = useMemo(() => browserClient(), []);
  const store = useMemo(() => (client ? athleteStore(client, athleteId) : null), [client, athleteId]);
  let access: AthleteAccess;
  if (state === null) access = { kind: "loading" };
  else if (state.kind !== "ok") access = state.kind === "error" ? { kind: "error" } : { kind: "signed-out" };
  else {
    const link = state.athletes.find((a) => a.athleteId === athleteId);
    access = link && client && store ? { kind: "ok", coachId: state.coachId, link, client, store } : { kind: "no-access" };
  }
  return { access, reload };
}
