// A yes/no question about the signed-in account ("does a coach write my strength plan?"), asked once and remembered,
// shared by the web and the phone. A "no" is asked again after a while: the phone app stays open for days, and the
// coach may write the first plan meanwhile.

import type { WydolniClient } from "./supabase";

export type AccountQuestion = (client: WydolniClient, userId: string) => Promise<boolean>;

/** How long a "no" is believed. */
export const NO_LASTS_MS = 5 * 60_000;

/** Asks `question` once per account; false without an account and when the question fails. */
export function accountFact(client: () => WydolniClient | null, question: AccountQuestion, now: () => number = Date.now): () => Promise<boolean> {
  let cached: { userId: string; at: number; result: Promise<boolean>; yes: boolean } | null = null;
  return async () => {
    const db = client();
    if (!db) return false;
    const { data } = await db.auth.getSession();
    const userId = data.session?.user.id;
    if (!userId) return false;
    if (cached?.userId !== userId || (!cached.yes && now() - cached.at >= NO_LASTS_MS)) {
      const entry = { userId, at: now(), result: question(db, userId).catch(() => false), yes: false };
      void entry.result.then((yes) => (entry.yes = yes));
      cached = entry;
    }
    return cached.result;
  };
}
