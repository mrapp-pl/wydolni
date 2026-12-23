"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type DragEvent } from "react";
import { ActivityParseError, type ActivityParseErrorCode, type ParsedActivity } from "@wydolni/core/activity-model";
import { MAX_ACTIVITY_FILE_MB } from "@wydolni/core/activity-import";
import { ZipError } from "@wydolni/core/activity-zip";
import type { ActivitiesRepo, ActivityRow } from "@wydolni/data/activities";
import { loadShoesForJournal, suggestShoeId, type Shoe } from "@wydolni/data/shoes";
import { t, tp, type MessageKey } from "@wydolni/ui-tokens/i18n";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Icon } from "@/components/ui/Icon";
import { getStore } from "@/lib/data";
import type { PlanDayRow } from "@wydolni/data/plan";
import { createPlanLinks, type PlanLinks } from "@wydolni/data/plan-link";
import { dayLabel } from "@/components/plan/format";
import { rememberMatchDismissed, sessionName } from "./plan-session";
import { ShoeSelect } from "./controls";
import { Disclosure } from "@/components/ui/Disclosure";
import { DropZone } from "@/components/ui/DropZone";
import { retryAfterSeconds } from "@wydolni/core/rate-limit";
import { RateLimitedError, pickedFromFile, runBatchImport, unwrapGzip, zipErrorCode, type BatchProgress, type ImportFailure, type ImportInput } from "./batch-import";
import { activityTitle, shortDate } from "./format";

/** The planned session of a just-imported run: linked at once on its own day, a question for a neighbouring day. */
interface PlanMatch {
  row: PlanDayRow;
  state: "ask" | "confirmed" | "failed" | "dismissed";
}

type Result =
  | { kind: "added"; activity: ActivityRow; id: string; title: string; rpe: number | null; shoeId: string | null; match: PlanMatch | null }
  | { kind: "duplicate"; id: string; date: string }
  | { kind: "error"; message: string };

/** FIT dekoduje serwer (licencja Garmin FIT SDK — patrz api/activities/parse); plik nie jest tam zapisywany. */
async function parseFitOnServer(input: ImportInput): Promise<ParsedActivity> {
  const res = await fetch(`/api/activities/parse?name=${encodeURIComponent(input.name.split("/").pop() ?? input.name)}`, {
    method: "POST",
    headers: { "Content-Type": "application/octet-stream" },
    body: new Blob([input.bytes as BlobPart]),
  });
  // Limit serwera (FIT: 200 na minutę na konto, 20 bez logowania): import wielu plików czeka tyle, ile każe nagłówek Retry-After.
  if (res.status === 429) throw new RateLimitedError(retryAfterSeconds(res.headers.get("Retry-After"), Date.now()));
  const body = (await res.json()) as ParsedActivity | { error: ActivityParseErrorCode };
  if ("error" in body) throw new ActivityParseError(body.error);
  return body;
}

/** Plik `.gz` (np. z folderu activities archiwum Stravy) najpierw rozpakowujemy w przeglądarce. */
async function parseFile(packed: ImportInput): Promise<ParsedActivity> {
  const { detectActivityFile, parseActivityFile } = await import("@wydolni/core/activity-import");
  const input = await unwrapGzip(packed);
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

function errorCode(error: unknown): string {
  if (error instanceof ActivityParseError) return error.code;
  if (error instanceof RateLimitedError) return "RATE_LIMITED";
  if (error instanceof ZipError) return zipErrorCode(error);
  return "UNKNOWN";
}
const isZipName = (name: string): boolean => /\.zip$/i.test(name);

/** Summary of a multi-file import: what was added (kept for undo), how many were duplicates, which files failed. */
interface Batch {
  added: string[];
  duplicates: number;
  rated: number;
  /** runs linked to a planned session of their day */
  linked: number;
  /** the runs that ticked their session; undoing the import puts only these sessions back */
  ticked: Pick<ActivityRow, "id" | "plan_day_id">[];
  unreadable: ImportFailure[];
  stopped: boolean;
  undone: number | null;
}

/**
 * Plik (albo dwa pliki jednego treningu — `merge`) → model aktywności → zapis. GPX i TCX parsuje przeglądarka,
 * FIT serwer. Nowy trening dostaje od razu parę ostatnio używaną w tym sporcie (zmiana w wyniku importu albo
 * w szczegółach treningu).
 */
async function importFiles(repo: ActivitiesRepo, links: PlanLinks, files: ImportInput[], shoes: Shoe[] | null, merge: boolean): Promise<Result> {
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
    // The workout is saved; a plan that could not be read or written must not look like a failed import.
    const hit = await links.afterSave(added).catch(() => null);
    const match: PlanMatch | null = hit ? { row: hit.row, state: hit.linked ? "confirmed" : "ask" } : null;
    return { kind: "added", activity: added, id: added.id, title: activityTitle(added), rpe: added.rpe ?? null, shoeId, match };
  } catch (error) {
    return { kind: "error", message: t(`journal.import.errors.${errorCode(error)}` as MessageKey) };
  }
}

export function ImportCard({ repo, onImported }: { repo: ActivitiesRepo; onImported: () => void }) {
  const links = useMemo(() => createPlanLinks(getStore()), []);
  const input = useRef<HTMLInputElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [results, setResults] = useState<Result[]>([]);
  const [shoes, setShoes] = useState<Shoe[] | null>(null);
  const [merge, setMerge] = useState(false);
  const [progress, setProgress] = useState<BatchProgress | null>(null);
  const [batch, setBatch] = useState<Batch | null>(null);
  // Zatrzymanie długiego importu (np. całe archiwum Stravy): kończymy po bieżącym pliku, dodane zostają (można cofnąć).
  const stopRequested = useRef(false);
  const [stopping, setStopping] = useState(false);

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
      const hasZip = list.some((f) => isZipName(f.name));
      const tooBig = list.some((f) => f.size > MAX_ACTIVITY_FILE_MB * 1024 * 1024);
      if (list.length === 1 && !hasZip && !tooBig) out.push(await importFiles(repo, links, await readInputs(list), pairs, false));
      else if (merge && list.length === 2 && !hasZip && !tooBig) out.push(await importFiles(repo, links, await readInputs(list), pairs, true));
      else {
        stopRequested.current = false;
        setStopping(false);
        // Pliki i archiwa czytamy kawałkami, po jednym treningu — wielogigabajtowe archiwum nie trafia w całości do pamięci.
        const done = await runBatchImport(list.map(pickedFromFile), {
          repo,
          parse: parseFile,
          onProgress: setProgress,
          shouldStop: () => stopRequested.current,
        });
        const nothing = { linked: 0, ticked: [] };
        const plan = done.added.length > 0 ? await links.afterBatch(done.added).catch(() => nothing) : nothing;
        setBatch({ ...done, ...plan, undone: null });
        changed = done.added.length > 0;
      }
    } catch {
      setFailed(true);
    } finally {
      setResults(out);
      setProgress(null);
      setStopping(false);
      setBusy(false);
    }
    if (changed || out.some((r) => r.kind === "added")) onImported();
  }

  async function undoBatch() {
    if (!batch || batch.undone !== null || busy) return;
    setBusy(true);
    try {
      for (const id of batch.added) await repo.remove(id);
      for (const row of batch.ticked) await links.release(row).catch(() => undefined);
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

  /** Yes = link and tick the session; no = remember it (and undo the link that was made on import). */
  async function answerMatch(index: number, confirm: boolean) {
    const current = results[index];
    if (!current || current.kind !== "added" || !current.match) return;
    const { row, state } = current.match;
    const set = (next: PlanMatch["state"], activity = current.activity) =>
      setResults((rs) => rs.map((r, i) => (i === index && r.kind === "added" && r.match ? { ...r, activity, match: { row, state: next } } : r)));
    if (!confirm) rememberMatchDismissed(current.id);
    if (!confirm && state !== "confirmed") return set("dismissed");
    try {
      const saved = confirm ? await links.change(current.activity, row) : await links.change({ ...current.activity, plan_day_id: row.id }, null, row.status === "done" || row.status === "changed");
      setFailed(false);
      set(confirm ? "confirmed" : "dismissed", saved);
      onImported();
    } catch {
      if (confirm) set("failed");
      else setFailed(true);
    }
  }

  function stopBatch() {
    stopRequested.current = true;
    setStopping(true);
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
      {/* Postęp i udane wpisy: uprzejmy komunikat. Błędy są osobno (role="alert"), nigdy wewnątrz regionu aria-live. */}
      <div aria-live="polite" className="flex flex-col gap-2 empty:hidden">
        {busy ? (
          <p className="text-sm text-muted">
            {progress ? t("journal.import.batch.progress", { done: String(progress.done), total: String(progress.total) }) : t("journal.import.reading")}
            {stopping ? ` ${t("journal.import.batch.stopping")}` : null}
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
            {batch.rated > 0 && batch.undone === null ? `. ${tp("journal.import.batch.rated", batch.rated)}` : null}
            {batch.linked > 0 && batch.undone === null ? `${batch.rated > 0 ? "" : "."} ${t("journal.import.match.batch", { count: batch.linked })}` : null}
            {batch.stopped && batch.undone === null ? `${batch.rated > 0 || batch.linked > 0 ? "" : "."} ${t("journal.import.batch.stopped")}` : null}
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
              {r.kind === "added" ? `${t("journal.import.done", { title: r.title })}${r.rpe !== null ? ` ${t("journal.import.rpeFromWatch", { value: r.rpe })}` : ""}` : t("journal.import.duplicate", { date: r.date })}
              <Link href={`/app/dziennik/${r.id}`} className="inline-flex min-h-11 items-center font-semibold text-accent underline-offset-2 hover:underline">
                {t("journal.import.open")}
              </Link>
              {r.kind === "added" && r.match && r.match.state !== "dismissed" ? (
                <div className="mt-1 flex basis-full flex-wrap items-center gap-2">
                  {r.match.state === "confirmed" ? (
                    <>
                      <span>{t("journal.import.match.confirmed", { what: sessionName(r.match.row) })}</span>
                      <Button size="sm" variant="ghost" onClick={() => void answerMatch(i, false)}>
                        {t("journal.import.match.undo")}
                      </Button>
                    </>
                  ) : (
                    <>
                      <span>{t("journal.import.match.question", { what: sessionName(r.match.row), day: dayLabel(r.match.row.day) })}</span>
                      <Button size="sm" variant="secondary" onClick={() => void answerMatch(i, true)}>
                        {t("journal.import.match.confirm")}
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => void answerMatch(i, false)}>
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
      {/* Odliczanie zmienia się co sekundę — poza regionem aria-live, żeby czytnik ekranu nie mówił bez przerwy. */}
      {busy && progress?.waitS ? <p className="text-sm text-muted">{t("journal.import.batch.waiting", { seconds: String(progress.waitS) })}</p> : null}
      {busy && progress && !stopping ? (
        <div>
          <Button variant="secondary" size="sm" onClick={stopBatch}>
            {t("journal.import.batch.stop")}
          </Button>
        </div>
      ) : null}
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
