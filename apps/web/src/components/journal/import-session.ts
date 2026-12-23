// The running import of a whole history. It lives outside the card: importing years of workouts takes minutes, and the
// user may look at Today or the Trends meanwhile. Coming back to the journal shows the same progress, the same "stop"
// and, at the end, the same summary. One import at a time; nothing is stored, closing the tab ends it (with a warning).

import { useSyncExternalStore } from "react";
import type { ActivitiesRepo } from "@wydolni/data/activities";
import type { PlanLinks } from "@wydolni/data/plan-link";
import { activeBackend } from "@wydolni/data/remote";
import { AccountDataError } from "@wydolni/data/supabase";
import { getStore } from "@/lib/data";
import type { BatchProgress, BatchResult } from "./batch-import";

/** Files handled at once: with one, a history of 2000 workouts would wait mostly for the network. */
const PARALLEL = 4;
/** The screen is redrawn at most this often: thousands of files are skipped in milliseconds each. */
const PROGRESS_EVERY_MS = 150;

const MIN_FILES_FOR_ESTIMATE = 30;

/** The finished import together with what it did in the plan (runs linked to a planned session of their day). */
export type PlannedBatch = BatchResult & Awaited<ReturnType<PlanLinks["afterBatch"]>>;

export interface ImportSession {
  running: boolean;
  stopping: boolean;
  /** null = still reading the archive */
  progress: (BatchProgress & { minutesLeft: number | null }) | null;
  /** the finished import, until the user leaves the journal */
  result: PlannedBatch | null;
}

const IDLE: ImportSession = { running: false, stopping: false, progress: null, result: null };

const NOT_LINKED = { linked: 0, ticked: [] };

let session: ImportSession = IDLE;
const listeners = new Set<() => void>();

function set(patch: Partial<ImportSession>): void {
  session = { ...session, ...patch };
  for (const listener of listeners) listener();
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

export function useImportSession(): ImportSession {
  return useSyncExternalStore(subscribe, () => session, () => IDLE);
}

/** An estimate from the pace so far; null for the first files and for the last minute. */
export function minutesLeft({ done, total }: Pick<BatchProgress, "done" | "total">, elapsedMs: number): number | null {
  if (done < MIN_FILES_FOR_ESTIMATE) return null;
  const minutes = Math.ceil(((elapsedMs / done) * (total - done)) / 60_000);
  return minutes > 1 ? minutes : null;
}

const warnBeforeClose = (event: BeforeUnloadEvent) => event.preventDefault();

/**
 * The journal writes to whoever is signed in at that moment. An import that outlives a sign-out must not go on into the
 * browser's storage or into the next person's account, so every write first checks that the account is still the same.
 */
export async function guardedRepo(repo: ActivitiesRepo, account: () => Promise<string | null>): Promise<Pick<ActivitiesRepo, "list" | "unfinishedImports" | "addImported" | "addImportedAgain" | "completeImport" | "mergeUnfinished" | "update">> {
  const owner = await account();
  const same = async () => {
    if ((await account()) !== owner) throw new AccountDataError("activities", "401", "account changed during the import");
  };
  return {
    list: () => repo.list(),
    unfinishedImports: () => repo.unfinishedImports(),
    addImported: async (data) => (await same(), repo.addImported(data)),
    addImportedAgain: async (data) => (await same(), repo.addImportedAgain(data)),
    completeImport: async (id, data) => (await same(), repo.completeImport(id, data)),
    mergeUnfinished: async (unfinishedId, wholeId) => (await same(), repo.mergeUnfinished(unfinishedId, wholeId)),
    update: async (id, patch) => (await same(), repo.update(id, patch)),
  };
}

/** Runs the import; rejects only when the journal cannot be read at the start. */
export async function startImport(repo: ActivitiesRepo, files: readonly File[]): Promise<void> {
  if (session.running) return;
  set({ ...IDLE, running: true });
  window.addEventListener("beforeunload", warnBeforeClose);
  try {
    const [{ pickedFromFile, runBatchImport }, { parseFile }, { createPlanLinks }] = await Promise.all([import("./batch-import"), import("./parse-file"), import("@wydolni/data/plan-link")]);
    const target = await guardedRepo(repo, async () => (await activeBackend(getStore()))?.userId ?? null);
    const startedAt = Date.now();
    let shownAt = 0;
    const result = await runBatchImport(files.map(pickedFromFile), {
      repo: target,
      parse: parseFile,
      parallel: PARALLEL,
      shouldStop: () => session.stopping,
      onProgress: (progress) => {
        const now = Date.now();
        if (now - shownAt < PROGRESS_EVERY_MS && progress.waitS === null && progress.done < progress.total) return;
        shownAt = now;
        set({ progress: { ...progress, minutesLeft: minutesLeft(progress, now - startedAt) } });
      },
    });
    // Rows are linked by their id, so after a change of account nothing is found and nothing is written.
    const plan = result.added.length > 0 && result.stopped !== "session" ? await createPlanLinks(getStore()).afterBatch(result.added).catch(() => NOT_LINKED) : NOT_LINKED;
    set({ ...IDLE, result: { ...result, ...plan } });
  } catch (error) {
    set(IDLE);
    throw error;
  } finally {
    window.removeEventListener("beforeunload", warnBeforeClose);
  }
}

/** Ends after the files that are being handled now; what was added stays. */
export function stopImport(): void {
  if (session.running) set({ stopping: true });
}

/** Drops the summary of a finished import (a running one goes on). */
export function clearImport(): void {
  if (!session.running && session.result) set(IDLE);
}
