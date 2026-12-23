"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type DragEvent } from "react";
import { ActivityParseError } from "@wydolni/core/activity-model";
import { MAX_ACTIVITY_FILE_MB } from "@wydolni/core/activity-import";
import type { ActivitiesRepo } from "@wydolni/data/activities";
import { loadShoesForJournal, suggestShoeId, type Shoe } from "@wydolni/data/shoes";
import { t, tp, type MessageKey } from "@wydolni/ui-tokens/i18n";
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
import { DropZone } from "@/components/ui/DropZone";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { saveErrorKind } from "@wydolni/data/save-error";
import type { BatchResult, ImportInput } from "./batch-import";
import { clearImport, startImport, stopImport, useImportSession, type ImportSession } from "./import-session";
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
  | { kind: "added"; id: string; title: string; rpe: number | null; shoeId: string | null; match: PlanMatch | null }
  | { kind: "duplicate"; id: string; date: string }
  | { kind: "error"; message: string };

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

const isZipName = (name: string): boolean => /\.zip$/i.test(name);

/**
 * Plik (albo dwa pliki jednego treningu — `merge`) → model aktywności → zapis. GPX i TCX parsuje przeglądarka,
 * FIT serwer. Nowy trening dostaje od razu parę ostatnio używaną w tym sporcie (zmiana w wyniku importu albo
 * w szczegółach treningu).
 */
async function importFiles(repo: ActivitiesRepo, files: ImportInput[], shoes: Shoe[] | null, merge: boolean): Promise<Result> {
  const [{ prepareImport }, { mergeActivities }, { parseFile }, { ConnectionError, RateLimitedError, zipErrorCode }, { ZipError }] = await Promise.all([
    import("@wydolni/core/activity-model"),
    import("@wydolni/core/activity-merge"),
    import("./parse-file"),
    import("./batch-import"),
    import("@wydolni/core/activity-zip"),
  ]);
  const errorCode = (error: unknown): string => {
    if (error instanceof ActivityParseError) return error.code;
    if (error instanceof RateLimitedError) return "RATE_LIMITED";
    if (error instanceof ConnectionError) return "CONNECTION";
    if (error instanceof ZipError) return zipErrorCode(error);
    const kind = saveErrorKind(error);
    return kind === null ? "UNKNOWN" : ({ rejected: "REJECTED", connection: "CONNECTION", session: "SESSION", storage: "STORAGE" } as const)[kind];
  };
  try {
    const parts = await Promise.all(files.map(parseFile));
    const parsed = merge ? mergeActivities(parts[0]!, parts[1]!) : parts[0]!;
    const result = await repo.importActivity(prepareImport(parsed));
    if (result.status === "duplicate") return { kind: "duplicate", id: result.activity.id, date: shortDate(result.activity.local_date) };
    const added = result.activity;
    const shoeId = shoes ? suggestShoeId(shoes, await repo.list(), { sport: added.sport }, added.id) : null;
    if (shoeId) await repo.update(added.id, { shoe_id: shoeId });
    return { kind: "added", id: added.id, title: activityTitle(added), rpe: added.rpe ?? null, shoeId, match: await findPlanMatch(added) };
  } catch (error) {
    return { kind: "error", message: t(`journal.import.errors.${errorCode(error)}` as MessageKey) };
  }
}

const MAX_LISTED_FAILURES = 100;
/** Below this many files the import is over before an estimate or advice would be read. */
const LONG_IMPORT_FILES = 50;

function ImportProgress({ progress }: { progress: NonNullable<ImportSession["progress"]> }) {
  const { done, total, waitS, minutesLeft } = progress;
  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm text-ink">
        {t("journal.import.batch.progress", { done: String(done), total: String(total) })}
        {minutesLeft !== null ? ` ${t("journal.import.batch.left", { minutes: String(minutesLeft) })}` : null}
      </p>
      <ProgressBar fraction={total > 0 ? done / total : 0} label={t("journal.import.batch.running")} />
      {total >= LONG_IMPORT_FILES ? <p className="text-sm text-muted">{t("journal.import.batch.keepOpen")}</p> : null}
      {waitS !== null ? <p className="text-sm text-muted">{t("journal.import.batch.waiting", { seconds: String(waitS) })}</p> : null}
    </div>
  );
}

/** What the import did, in one paragraph; `undone` = how many workouts "Cofnij import" removed. */
function ImportSummary({ batch, undone }: { batch: BatchResult; undone: number | null }) {
  const lines =
    undone !== null
      ? [undone > 0 ? t("journal.import.batch.undone", { count: String(undone) }) : t("journal.import.batch.undoneFilled")]
      : [
          t("journal.import.batch.summary", {
            imported: String(batch.added.length),
            duplicates: String(batch.duplicates),
            unreadable: String(batch.unreadable.length),
          }) + ".",
          batch.duplicates > 0 ? t("journal.import.batch.duplicatesNote") : null,
          batch.rated > 0 ? tp("journal.import.batch.rated", batch.rated) : null,
          batch.filled.length > 0 ? tp("journal.import.batch.filled", batch.filled.length) : null,
          batch.completed.length > 0 ? tp("journal.import.batch.completed", batch.completed.length) : null,
          batch.skipped > 0 ? tp("journal.import.batch.skipped", batch.skipped) : null,
          batch.stopped === "user" ? t("journal.import.batch.stopped") : null,
        ];
  return <p className="rounded-control bg-ok-soft px-3 py-2 text-sm text-ink">{lines.filter(Boolean).join(" ")}</p>;
}

export function ImportCard({ repo, onImported }: { repo: ActivitiesRepo; onImported: () => void }) {
  const input = useRef<HTMLInputElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [dragging, setDragging] = useState(false);
  const [working, setWorking] = useState(false);
  const [failed, setFailed] = useState(false);
  const [results, setResults] = useState<Result[]>([]);
  const [shoes, setShoes] = useState<Shoe[] | null>(null);
  const [merge, setMerge] = useState(false);
  // Import całej historii trwa minuty i żyje poza kartą (import-session): przejście na inny ekran go nie przerywa.
  const session = useImportSession();
  const batch = session.result;
  const [undone, setUndone] = useState<number | null>(null);
  const busy = working || session.running;

  const reported = useRef(batch);
  useEffect(() => {
    if (!batch || batch === reported.current) return;
    reported.current = batch;
    if (batch.added.length + batch.filled.length + batch.completed.length > 0) onImported();
  }, [batch, onImported]);
  useEffect(() => clearImport, []);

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
    setWorking(true);
    setResults([]);
    clearImport();
    setUndone(null);
    setFailed(false);
    const out: Result[] = [];
    try {
      const pairs = await loadShoesForJournal(getStore());
      setShoes(pairs);
      const hasZip = list.some((f) => isZipName(f.name));
      const tooBig = list.some((f) => f.size > MAX_ACTIVITY_FILE_MB * 1024 * 1024);
      if (list.length === 1 && !hasZip && !tooBig) out.push(await importFiles(repo, await readInputs(list), pairs, false));
      else if (merge && list.length === 2 && !hasZip && !tooBig) out.push(await importFiles(repo, await readInputs(list), pairs, true));
      // Pliki i archiwa czytamy kawałkami, po kilka treningów — wielogigabajtowe archiwum nie trafia w całości do pamięci.
      else await startImport(repo, list);
    } catch {
      setFailed(true);
    } finally {
      setResults(out);
      setWorking(false);
    }
    if (out.some((r) => r.kind === "added")) onImported();
  }

  async function undoBatch() {
    if (!batch || undone !== null || busy) return;
    setWorking(true);
    setFailed(false);
    try {
      await repo.removeMany(batch.added);
      const now = new Map((batch.filled.length > 0 ? await repo.list() : []).map((a) => [a.id, a]));
      for (const { id, values } of batch.filled) {
        // Only what this import wrote: a name or rating the user has changed since is theirs.
        const patch = Object.fromEntries((["title", "rpe"] as const).filter((f) => values[f] !== undefined && now.get(id)?.[f] === values[f]).map((f) => [f, null]));
        if (Object.keys(patch).length > 0) await repo.update(id, patch);
      }
      setUndone(batch.added.length);
      onImported();
    } catch {
      setFailed(true);
    } finally {
      setWorking(false);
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
    void handle(event.dataTransfer.files);
  }

  return (
    <Card className="flex flex-col gap-3">
      {/* Jedna zwarta strefa: przeciągnij plik albo wybierz — bez osobnego nagłówka i objaśnień nad polem. */}
      <DropZone dragging={dragging} onDragActive={setDragging} onFiles={onDrop} emphasis="muted" className="justify-between">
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
          accept=".fit,.gpx,.tcx,.gz,.zip,application/zip,application/gzip,application/gpx+xml,application/vnd.garmin.tcx+xml,application/vnd.ant.fit"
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
      </DropZone>
      <label className="flex min-h-11 items-center gap-2 text-sm text-ink">
        <input type="checkbox" checked={merge} onChange={(event) => setMerge(event.currentTarget.checked)} className="size-5 accent-accent" />
        {t("journal.import.merge")}
      </label>
      <Disclosure summary={t("journal.import.helpSummary")}>
        <div className="flex flex-col gap-2 text-sm text-muted">
          <p>
            {t("journal.import.hint")} {t("journal.import.hintBatch")}
          </p>
          <p>{t("journal.import.hintStrava")}</p>
          <p>{t("journal.import.hintGarmin")}</p>
          <p>{t("journal.sync")}</p>
        </div>
      </Disclosure>
      {/* Licznik plików zmienia się co chwilę — poza regionem aria-live, żeby czytnik ekranu nie mówił bez przerwy. */}
      {session.running && session.progress ? <ImportProgress progress={session.progress} /> : null}
      {/* Udane wpisy: uprzejmy komunikat. Błędy są osobno (role="alert"), nigdy wewnątrz regionu aria-live. */}
      <div aria-live="polite" className="flex flex-col gap-2 empty:hidden">
        {busy ? (
          <p className="text-sm text-muted">{session.stopping ? t("journal.import.batch.stopping") : session.progress ? t("journal.import.batch.running") : t("journal.import.reading")}</p>
        ) : null}
        {batch && !busy ? <ImportSummary batch={batch} undone={undone} /> : null}
        {results.map((r, i) =>
          r.kind === "error" ? null : (
            <div
              key={i}
              className={[
                "flex flex-wrap items-center gap-x-3 rounded-control px-3 py-2 text-sm text-ink",
                r.kind === "added" ? "bg-ok-soft" : "bg-warn-soft",
              ].join(" ")}
            >
              {r.kind === "added" ? `${t("journal.import.done", { title: r.title })}${r.rpe !== null ? ` ${t("journal.import.rpeFromWatch", { value: r.rpe })}` : ""}` : t("journal.import.duplicate", { date: r.date })}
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
      {session.running && session.progress && !session.stopping ? (
        <div>
          <Button variant="secondary" size="sm" onClick={stopImport}>
            {t("journal.import.batch.stop")}
          </Button>
        </div>
      ) : null}
      {batch && !busy && batch.stopped !== null && batch.stopped !== "user" && undone === null ? (
        <p role="alert" className="rounded-control bg-warn-soft px-3 py-2 text-sm text-ink">
          {t(`journal.import.batch.stoppedBy.${batch.stopped}`)}
        </p>
      ) : null}
      {batch && !busy && undone === null && batch.added.length + batch.filled.length > 0 ? (
        <div>
          <Button variant="secondary" size="sm" onClick={() => void undoBatch()}>
            {t("journal.import.batch.undo")}
          </Button>
        </div>
      ) : null}
      {batch?.health && !busy && undone === null ? (
        <p className="text-sm text-ink">
          {t("journal.import.batch.health")}{" "}
          <Link href="/app/polaczenia" className="inline-flex min-h-11 items-center font-semibold text-accent underline-offset-2 hover:underline">
            {t("journal.import.batch.healthOpen")}
          </Link>
        </p>
      ) : null}
      {batch && batch.unreadable.length > 0 ? (
        <Disclosure summary={t("journal.import.batch.failures", { count: String(batch.unreadable.length) })}>
          <ul className="flex flex-col gap-2 text-sm">
            {batch.unreadable.slice(0, MAX_LISTED_FAILURES).map((f, i) => (
              <li key={i}>
                <span className="break-all font-semibold">{f.name.split("/").pop()}</span>
                {" — "}
                {t(`journal.import.errors.${f.code}` as MessageKey)}
              </li>
            ))}
          </ul>
          {batch.unreadable.length > MAX_LISTED_FAILURES ? (
            <p className="mt-2 text-sm text-muted">{t("journal.import.batch.moreFailures", { count: String(batch.unreadable.length - MAX_LISTED_FAILURES) })}</p>
          ) : null}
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
