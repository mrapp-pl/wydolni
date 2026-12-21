"use client";

import { useEffect, useState } from "react";
import { hasActiveAthletes } from "@wydolni/data/coach-athletes";
import { browserClient } from "./supabase/client";

// Does the signed-in user coach anyone? Drives the "Podopieczni" menu entry for accounts that did not switch the
// coach module on (e.g. right after accepting an invite). One small query per signed-in account (cached for the
// page's lifetime); the answer is only a menu hint — what the coach may read is decided by RLS on every request.

let cached: { userId: string; result: Promise<boolean> } | null = null;

async function check(): Promise<boolean> {
  const client = browserClient();
  if (!client) return false;
  const { data } = await client.auth.getSession();
  const userId = data.session?.user.id;
  if (!userId) return false;
  if (cached?.userId !== userId) cached = { userId, result: hasActiveAthletes(client, userId).catch(() => false) };
  return cached.result;
}

/** True when the signed-in account has at least one active link as coach (false without an account). */
export function useCoachesAnyone(): boolean {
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
  }, []);
  return on;
}
