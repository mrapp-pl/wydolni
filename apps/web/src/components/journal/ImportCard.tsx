"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type DragEvent } from "react";
import { ActivityParseError, type ActivityParseErrorCode, type ParsedActivity } from "@wydolni/core/activity-model";
import type { ActivitiesRepo } from "@wydolni/data/activities";
import { loadShoesForJournal, suggestShoeId, type Shoe } from "@wydolni/data/shoes";
import { t, type MessageKey } from "@wydolni/ui-tokens/i18n";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Icon } from "@/components/ui/Icon";
import { getStore } from "@/lib/data";
import { formatKm } from "@wydolni/core/plan-week";
import { suggestPlannedSession } from "@wydolni/core/plan-match";
import { planDayHeadline, planDayKm } from "@wydolni/data/plan";
import { repos } from "@/components/plan/data";
import { toAdaptDay } from "@/components/plan/adapt";
import { ShoeSelect } from "./controls";
import { Disclosure } from "@/components/ui/Disclosure";
import { expandInputs, type ImportFailure, type ImportInput } from "./batch-import";
import { activityTitle, shortDate } from "./format";

/** A pending planned session proposed for a just-imported run; `state` follows the user's answer. */
interface PlanMatch {
  rowId: string;
  what: string;
  state: "ask" | "confirmed" | "failed" | "dismissed";
}

const matchDismissKey = (activityId: string) => `wydolni:plan-match-dismissed:${activityId}`;

function matchDismissed(activityId: string): boolean {
  try {
    return window.localStorage.getItem(matchDismissKey(activityId)) === "1";
  } catch {
    return false;
  }
}

function rememberMatchDismissed(activityId: string) {
  try {
    window.localStorage.setItem(matchDismissKey(activityId), "1");
  } catch {
    // no storage (private mode): the question stays hidden until the next visit
  }
}

/** The planned session on the run's local day that fits it, unless the user already said no for this activity. */
async function findPlanMatch(activity: { id: string; local_date: string; distance_m: number | null; sport: string }): Promise<PlanMatch | null> {
  if (activity.sport !== "run" || matchDismissed(activity.id)) return null;
  try {
    const rows = await repos().plan.listRange(activity.local_date, activity.local_date);
    const hit = suggestPlannedSession({ date: activity.local_date, distanceKm: (activity.distance_m ?? 0) / 1000 }, rows.map(toAdaptDay));
    const row = hit ? rows.find((r) => r.id === hit.id) : undefined;
    if (!row) return null;
    const head = planDayHeadline(row);
    return { rowId: row.id, what: row.title?.trim() || head.catalog?.name || `${formatKm(planDayKm(row))} km`, state: "ask" };
  } catch {
    return null;
  }
}

type Result =
  | { kind: "added"; id: string; title: string; shoeId: string | null; match: PlanMatch | null }
  | { kind: "duplicate"; id: string; date: string }
  | { kind: "error"; message: string };

/** FIT dekoduje serwer (licencja Garmin FIT SDK — patrz api/activities/parse); plik nie jest tam zapisywany. */
async function parseFitOnServer(input: ImportInput): Promise<ParsedActivity> {
  const res = await fetch(`/api/activities/parse?name=${encodeURIComponent(input.name.split("/").pop() ?? input.name)}`, {
    method: "POST",
    headers: { "Content-Type": "application/octet-stream" },
    body: new Blob([input.bytes as BlobPart]),
  });
  const body = (await res.json()) as ParsedActivity | { error: ActivityParseErrorCode };
  if ("error" in body) throw new ActivityParseError(body.error);
  return body;
}

async function parseFile(input: ImportInput): Promise<ParsedActivity> {
  const { detectActivityFile, parseActivityFile } = await import("@wydolni/core/activity-import");
  return detectActivityFile(input.name, input.bytes) === "fit" ? parseFitOnServer(input) : parseActivityFile(input.name, input.bytes);
}

function readBuffer(file: File): Promise<ArrayBuffer> {
  if (typeof file.arrayBuffer === "function") return file.arrayBuffer();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as ArrayBuffer);
    reader.onerror = () => reject(reader.error);
    reader.readAsArrayBuffer(file);
  });
}

async function readInputs(files: File[]): Promise<ImportInput[]> {
  return Promise.all(files.map(async (file) => ({ name: file.name, bytes: new Uint8Array(await readBuffer(file)) })));
}

const errorCode = (error: unknown): string => (error instanceof ActivityParseError ? error.code : "UNKNOWN");
const isZipName = (name: string): boolean => /\.zip$/i.test(name);

/** Summary of a multi-file import: what was added (kept for undo), how many were duplicates, which files failed. */
interface Batch {
  added: string[];
  duplicates: number;
  unreadable: ImportFailure[];
  undone: number | null;
}

/** A batch (several files or an archive): per-file progress, duplicates skipped, nothing saved twice. */
async function importBatch(repo: ActivitiesRepo, inputs: ImportInput[], failures: ImportFailure[], onProgress: (done: number, total: number) => void): Promise<Batch> {
  const { prepareImport } = await import("@wydolni/core/activity-model");
  const batch: Batch = { added: [], duplicates: 0, unreadable: [...failures], undone: null };
  onProgress(0, inputs.length);
  for (const [index, input] of inputs.entries()) {
    try {
      const result = await repo.importActivity(prepareImport(await parseFile(input)));
      if (result.status === "added") batch.added.push(result.activity.id);
      else batch.duplicates++;
    } catch (error) {
      batch.unreadable.push({ name: input.name, code: errorCode(error) });
    }
    onProgress(index + 1, inputs.length);
  }
  return batch;
}

/**
 * Plik (albo dwa pliki jednego treningu — `merge`) → model aktywności → zapis. GPX i TCX parsuje przeglądarka,
 * FIT serwer. Nowy trening dostaje od razu parę ostatnio używaną w tym sporcie (zmiana w wyniku importu albo
 * w szczegółach treningu).
 */
async function importFiles(repo: ActivitiesRepo, files: ImportInput[], shoes: Shoe[] | null, merge: boolean): Promise<Result> {
  try {
    const [{ prepareImport }, { mergeActivities }] = await Promise.all([
      import("@wydolni/core/activity-model"),
      import("@wydolni/core/activity-merge"),
    ]);
    const parts = await Promise.all(files.map(parseFile));
    const parsed = merge ? mergeActivities(parts[0]!, parts[1]!) : parts[0]!;
    const result = await repo.importActivity(prepareImport(parsed));
    if (result.status === "duplicate") return { kind: "duplicate", id: result.activity.id, date: shortDate(result.activity.local_date) };
    const added = result.activity;
    const shoeId = shoes ? suggestShoeId(shoes, await repo.list(), { sport: added.sport }, added.id) : null;
    if (shoeId) await repo.update(added.id, { shoe_id: shoeId });
    return { kind: "added", id: added.id, title: activityTitle(added), shoeId, match: await findPlanMatch(added) };
  } catch (error) {
    return { kind: "error", message: t(`journal.import.errors.${errorCode(error)}` as MessageKey) };
  }
}

export function ImportCard({ repo, onImported }: { repo: ActivitiesRepo; onImported: () => void }) {
  const input = useRef<HTMLInputElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [results, setResults] = useState<Result[]>([]);
  const [shoes, setShoes] = useState<Shoe[] | null>(null);
  const [merge, setMerge] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [batch, setBatch] = useState<Batch | null>(null);

  // Wyłączony na czas importu przycisk gubi fokus; po zakończeniu wracamy na niego.
  const wasBusy = useRef(false);
  useEffect(() => {
    if (wasBusy.current && !busy) trigger.current?.focus();
    wasBusy.current = busy;
  }, [busy]);

  async function handle(files: FileList | File[]) {
    const list = Array.from(files);
    if (!list.length) return;
    if (busy) return;
    setBusy(true);
    setResults([]);
    setBatch(null);
    setProgress(null);
    setFailed(false);
    const out: Result[] = [];
    let changed = false;
    try {
      const pairs = await loadShoesForJournal(getStore());
      setShoes(pairs);
      const inputs = await readInputs(list);
      const hasZip = inputs.some((i) => isZipName(i.name));
      if (inputs.length === 1 && !hasZip) out.push(await importFiles(repo, inputs, pairs, false));
      else if (merge && inputs.length === 2 && !hasZip) out.push(await importFiles(repo, inputs, pairs, true));
      else {
        const expanded = await expandInputs(inputs);
        const done = await importBatch(repo, expanded.files, expanded.failures, (d, total) => setProgress({ done: d, total }));
        setBatch(done);
        changed = done.added.length > 0;
      }
    } catch {
      setFailed(true);
    } finally {
      setResults(out);
      setProgress(null);
      setBusy(false);
    }
    if (changed || out.some((r) => r.kind === "added")) onImported();
  }

  async function undoBatch() {
    if (!batch || batch.undone !== null || busy) return;
    setBusy(true);
    try {
      for (const id of batch.added) await repo.remove(id);
      setBatch({ ...batch, undone: batch.added.length });
      onImported();
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  async function changeShoe(index: number, id: string, shoeId: string | null) {
    try {
      await repo.update(id, { shoe_id: shoeId });
    } catch {
      setFailed(true);
      return;
    }
    setFailed(false);
    setResults((rs) => rs.map((r, i) => (i === index && r.kind === "added" ? { ...r, shoeId } : r)));
    onImported();
  }

  async function answerMatch(index: number, id: string, confirm: boolean) {
    const current = results[index];
    if (!current || current.kind !== "added" || !current.match) return;
    const { rowId } = current.match;
    const set = (state: PlanMatch["state"]) =>
      setResults((rs) => rs.map((r, i) => (i === index && r.kind === "added" && r.match ? { ...r, match: { ...r.match, state } } : r)));
    if (!confirm) {
      rememberMatchDismissed(id);
      set("dismissed");
      return;
    }
    try {
      await repos().plan.setStatus(rowId, "done");
      await repo.update(id, { plan_day_id: rowId });
      set("confirmed");
      onImported();
    } catch {
      set("failed");
    }
  }

  function onDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);
    void handle(event.dataTransfer.files);
  }

  return (
    <Card className="flex flex-col gap-3">
      {/* Jedna zwarta strefa: przeciągnij plik albo wybierz — bez osobnego nagłówka i objaśnień nad polem. */}
      <div
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={[
          "flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-control border border-dashed px-4 py-3 transition-colors",
          dragging ? "border-accent bg-accent-soft" : "border-muted/50",
        ].join(" ")}
      >
        <p className="flex items-center gap-2 text-sm text-ink">
          <Icon name="watch" size={18} className="shrink-0 text-muted" />
          {t("journal.import.drop")}
        </p>
        <Button ref={trigger} variant="secondary" size="sm" onClick={() => input.current?.click()} disabled={busy}>
          {t("journal.import.choose")}
        </Button>
        <input
          ref={input}
          type="file"
          accept=".fit,.gpx,.tcx,.zip,application/zip,application/gpx+xml,application/vnd.garmin.tcx+xml,application/vnd.ant.fit"
          multiple
          className="sr-only"
          tabIndex={-1}
          aria-hidden="true"
          data-testid="journal-file-input"
          onChange={(event) => {
            const files = event.currentTarget.files;
            if (files) void handle(Array.from(files));
            event.currentTarget.value = "";
          }}
        />
      </div>
      <label className="flex min-h-11 items-center gap-2 text-sm text-ink">
        <input type="checkbox" checked={merge} onChange={(event) => setMerge(event.currentTarget.checked)} className="size-5 accent-accent" />
        {t("journal.import.merge")}
      </label>
      <p className="text-sm text-muted">
        {t("journal.import.hint")} {t("journal.import.hintBatch")} {t("journal.sync")}
      </p>
      {/* Postęp i udane wpisy: uprzejmy komunikat. Błędy są osobno (role="alert"), nigdy wewnątrz regionu aria-live. */}
      <div aria-live="polite" className="flex flex-col gap-2 empty:hidden">
        {busy ? (
          <p className="text-sm text-muted">
            {progress ? t("journal.import.batch.progress", { done: String(progress.done), total: String(progress.total) }) : t("journal.import.reading")}
          </p>
        ) : null}
        {batch && !busy ? (
          <p className="rounded-control bg-ok-soft px-3 py-2 text-sm text-ink">
            {batch.undone !== null
              ? t("journal.import.batch.undone", { count: String(batch.undone) })
              : t("journal.import.batch.summary", {
                  imported: String(batch.added.length),
                  duplicates: String(batch.duplicates),
                  unreadable: String(batch.unreadable.length),
                })}
          </p>
        ) : null}
        {results.map((r, i) =>
          r.kind === "error" ? null : (
            <div
              key={i}
              className={[
                "flex flex-wrap items-center gap-x-3 rounded-control px-3 py-2 text-sm text-ink",
                r.kind === "added" ? "bg-ok-soft" : "bg-warn-soft",
              ].join(" ")}
            >
              {r.kind === "added" ? t("journal.import.done", { title: r.title }) : t("journal.import.duplicate", { date: r.date })}
              <Link href={`/app/dziennik/${r.id}`} className="inline-flex min-h-11 items-center font-semibold text-accent underline-offset-2 hover:underline">
                {t("journal.import.open")}
              </Link>
              {r.kind === "added" && r.match && r.match.state !== "dismissed" ? (
                <div className="mt-1 flex basis-full flex-wrap items-center gap-2">
                  {r.match.state === "confirmed" ? (
                    <span>{t("journal.import.match.confirmed")}</span>
                  ) : (
                    <>
                      <span>{t("journal.import.match.question", { what: r.match.what })}</span>
                      <Button size="sm" variant="secondary" onClick={() => void answerMatch(i, r.id, true)}>
                        {t("journal.import.match.confirm")}
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => void answerMatch(i, r.id, false)}>
                        {t("journal.import.match.dismiss")}
                      </Button>
                      {r.match.state === "failed" ? (
                        <span role="alert" className="basis-full text-bad">
                          {t("journal.import.match.error")}
                        </span>
                      ) : null}
                    </>
                  )}
                </div>
              ) : null}
              {r.kind === "added" && shoes ? (
                <ShoeSelect
                  shoes={shoes}
                  value={r.shoeId}
                  onChange={(shoeId) => void changeShoe(i, r.id, shoeId)}
                  aria-label={t("journal.shoe.importLabel", { title: r.title })}
                  className="mt-1 basis-full sm:max-w-sm"
                />
              ) : null}
            </div>
          ),
        )}
      </div>
      {batch && !busy && batch.undone === null && batch.added.length > 0 ? (
        <div>
          <Button variant="secondary" size="sm" onClick={() => void undoBatch()}>
            {t("journal.import.batch.undo")}
          </Button>
        </div>
      ) : null}
      {batch && batch.unreadable.length > 0 ? (
        <Disclosure summary={t("journal.import.batch.failures", { count: String(batch.unreadable.length) })}>
          <ul className="flex flex-col gap-2 text-sm">
            {batch.unreadable.map((f, i) => (
              <li key={i}>
                <span className="break-all font-semibold">{f.name.split("/").pop()}</span>
                {" — "}
                {t(`journal.import.errors.${f.code}` as MessageKey)}
              </li>
            ))}
          </ul>
        </Disclosure>
      ) : null}
      <div className="flex flex-col gap-2 empty:hidden">
        {failed ? (
          <p role="alert" className="text-sm text-bad">
            {t("common.saveError")}
          </p>
        ) : null}
        {results.map((r, i) =>
          r.kind === "error" ? (
            <p key={i} role="alert" className="rounded-control bg-bad-soft px-3 py-2 text-sm text-ink">
              {r.message}
            </p>
          ) : null,
        )}
      </div>
    </Card>
  );
}
