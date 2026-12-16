"use client";

import { useMemo, useRef, useState } from "react";
import { extractZipEntry, listZipEntries } from "@wydolni/core/activity-zip";
import { classifyImportedWorkouts, importableExternalIds, summarizeImportClassification, type ImportClassification } from "@wydolni/core/import-classify";
import { isPolarSessionFile, parsePolarSessions, POLAR_MAX_FILE_BYTES, type PolarSession } from "@wydolni/core/polar-flow";
import { createActivitiesRepo } from "@wydolni/data/activities";
import { t } from "@wydolni/ui-tokens/i18n";
import { browserInflateRaw } from "@/components/journal/batch-import";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Notice } from "@/components/ui/Notice";
import { SectionTitle } from "@/components/ui/SectionTitle";
import { getStore } from "@/lib/data";

const P = "settings.connections.polarImport";
const MAX_ZIP_BYTES = 200 * 1024 * 1024;

type State =
  | { kind: "idle" }
  | { kind: "reading" }
  | { kind: "preview"; sessions: PolarSession[]; classification: ImportClassification; skipped: number }
  | { kind: "saving" }
  | { kind: "saved"; count: number }
  | { kind: "error"; message: string };

const decoder = new TextDecoder();
const parseJson = (bytes: Uint8Array): unknown => {
  try {
    return JSON.parse(decoder.decode(bytes)) as unknown;
  } catch {
    return null;
  }
};

/** Session files from what was picked: a Polar Flow ZIP (only `training-session-*.json` are opened) or the JSON files. */
async function sessionFiles(files: File[]): Promise<Array<{ name: string; json: unknown; bytes: number }>> {
  const out: Array<{ name: string; json: unknown; bytes: number }> = [];
  for (const file of files) {
    if (/\.zip$/i.test(file.name)) {
      if (file.size > MAX_ZIP_BYTES) throw new Error("too_big");
      const zip = new Uint8Array(await file.arrayBuffer());
      for (const entry of listZipEntries(zip)) {
        if (entry.isDirectory || !isPolarSessionFile(entry.name)) continue;
        if (entry.size > POLAR_MAX_FILE_BYTES) {
          out.push({ name: entry.name, json: null, bytes: entry.size });
          continue;
        }
        const bytes = await extractZipEntry(zip, entry, browserInflateRaw);
        out.push({ name: entry.name, json: parseJson(bytes), bytes: bytes.length });
      }
    } else if (isPolarSessionFile(file.name)) {
      out.push({ name: file.name, json: file.size > POLAR_MAX_FILE_BYTES ? null : parseJson(new Uint8Array(await file.arrayBuffer())), bytes: file.size });
    }
  }
  return out;
}

/**
 * A session already saved from Polar (same `external_id`) is a duplicate even without a distance; the rest goes
 * through the shared start-time/distance check against the journal.
 */
function classify(sessions: PolarSession[], journal: ReadonlyArray<{ id: string; started_at: string; distance_m: number | null; external_id: string | null }>): ImportClassification {
  const saved = new Map(journal.filter((a) => a.external_id).map((a) => [a.external_id!, a.id]));
  const rest = classifyImportedWorkouts(
    sessions.filter((s) => !saved.has(s.externalId)),
    journal.map((a) => ({ id: a.id, startedAt: a.started_at, distanceM: a.distance_m })),
  );
  const again = sessions.filter((s) => saved.has(s.externalId)).map((s) => ({ externalId: s.externalId, status: "duplicate" as const, matchId: saved.get(s.externalId)! }));
  const counts = { ...rest.counts, duplicate: rest.counts.duplicate + again.length };
  return { rows: [...rest.rows, ...again], counts, summary: summarizeImportClassification(counts) };
}

/** Polar Flow account export → preview (new / duplicate / to check) → save the new ones as summaries (#2150). */
export function PolarImportCard() {
  const repo = useMemo(() => createActivitiesRepo(getStore()), []);
  const input = useRef<HTMLInputElement>(null);
  const [state, setState] = useState<State>({ kind: "idle" });

  async function pick(files: File[]) {
    if (files.length === 0) return;
    setState({ kind: "reading" });
    try {
      const { sessions, skipped } = parsePolarSessions(await sessionFiles(files));
      if (sessions.length === 0) {
        setState({ kind: "error", message: t(`${P}.noSessions`) });
        return;
      }
      const journal = await repo.list();
      setState({ kind: "preview", sessions, classification: classify(sessions, journal), skipped: skipped.length });
    } catch (error) {
      setState({ kind: "error", message: t(error instanceof Error && error.message === "too_big" ? `${P}.tooBig` : `${P}.unreadable`) });
    }
  }

  async function confirm(sessions: PolarSession[], classification: ImportClassification) {
    setState({ kind: "saving" });
    let count = 0;
    try {
      const wanted = new Set(importableExternalIds(classification));
      for (const s of sessions) {
        if (!wanted.has(s.externalId)) continue;
        await repo.addSummary(s);
        count++;
      }
      setState({ kind: "saved", count });
    } catch {
      // rows already saved have their external_id, so importing the same file again only adds the rest
      setState({ kind: "error", message: count > 0 ? t(`${P}.saveErrorPartial`, { count }) : t(`${P}.saveError`) });
    }
  }

  const busy = state.kind === "reading" || state.kind === "saving";
  return (
    <Card aria-labelledby="polar-import-title">
      <div className="flex flex-col gap-3 p-4">
        <SectionTitle size="lg" id="polar-import-title">{t(`${P}.title`)}</SectionTitle>
        <p className="text-sm text-muted">{t(`${P}.lead`)}</p>
        <div>
          <Button variant="secondary" size="sm" onClick={() => input.current?.click()} disabled={busy}>
            {t(`${P}.choose`)}
          </Button>
          <input
            ref={input}
            type="file"
            accept=".zip,.json,application/zip,application/json"
            multiple
            className="sr-only"
            tabIndex={-1}
            aria-hidden="true"
            data-testid="polar-file-input"
            onChange={(event) => {
              const files = event.currentTarget.files;
              if (files) void pick(Array.from(files));
              event.currentTarget.value = "";
            }}
          />
        </div>
        <div aria-live="polite" className="flex flex-col gap-3">
          {state.kind === "error" ? <Notice tone="bad">{state.message}</Notice> : null}
          {state.kind === "saved" ? <Notice tone="ok">{t(`${P}.saved`, { count: state.count })}</Notice> : null}
          {state.kind === "preview" ? (
            <>
              <p className="text-sm text-ink">{state.classification.summary}</p>
              {state.skipped > 0 ? <p className="text-sm text-muted">{t(`${P}.skipped`, { count: state.skipped })}</p> : null}
              <div className="flex flex-wrap gap-2">
                {state.classification.counts.new > 0 ? (
                  <Button onClick={() => void confirm(state.sessions, state.classification)}>{t(`${P}.confirm`, { count: state.classification.counts.new })}</Button>
                ) : null}
                <Button variant="ghost" onClick={() => setState({ kind: "idle" })}>{t(`${P}.cancel`)}</Button>
              </div>
            </>
          ) : null}
        </div>
      </div>
    </Card>
  );
}
