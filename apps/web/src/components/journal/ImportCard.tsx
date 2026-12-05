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
import { ShoeSelect } from "./controls";
import { activityTitle, shortDate } from "./format";

type Result =
  | { kind: "added"; id: string; title: string; shoeId: string | null }
  | { kind: "duplicate"; id: string; date: string }
  | { kind: "error"; message: string };

/** FIT dekoduje serwer (licencja Garmin FIT SDK — patrz api/activities/parse); plik nie jest tam zapisywany. */
async function parseFitOnServer(file: File): Promise<ParsedActivity> {
  const res = await fetch(`/api/activities/parse?name=${encodeURIComponent(file.name)}`, {
    method: "POST",
    headers: { "Content-Type": "application/octet-stream" },
    body: file,
  });
  const body = (await res.json()) as ParsedActivity | { error: ActivityParseErrorCode };
  if ("error" in body) throw new ActivityParseError(body.error);
  return body;
}

async function parseFile(file: File): Promise<ParsedActivity> {
  const { detectActivityFile, parseActivityFile } = await import("@wydolni/core/activity-import");
  const bytes = new Uint8Array(await file.arrayBuffer());
  return detectActivityFile(file.name, bytes) === "fit" ? parseFitOnServer(file) : parseActivityFile(file.name, bytes);
}

/**
 * Plik (albo dwa pliki jednego treningu — `merge`) → model aktywności → zapis. GPX i TCX parsuje przeglądarka,
 * FIT serwer. Nowy trening dostaje od razu parę ostatnio używaną w tym sporcie (zmiana w wyniku importu albo
 * w szczegółach treningu).
 */
async function importFiles(repo: ActivitiesRepo, files: File[], shoes: Shoe[] | null, merge: boolean): Promise<Result> {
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
    return { kind: "added", id: added.id, title: activityTitle(added), shoeId };
  } catch (error) {
    const code = error instanceof ActivityParseError ? error.code : "UNKNOWN";
    return { kind: "error", message: t(`journal.import.errors.${code}` as MessageKey) };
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
    setFailed(false);
    const out: Result[] = [];
    try {
      const pairs = await loadShoesForJournal(getStore());
      setShoes(pairs);
      if (merge && list.length === 2) out.push(await importFiles(repo, list, pairs, true));
      else for (const file of list) out.push(await importFiles(repo, [file], pairs, false));
    } catch {
      setFailed(true);
    } finally {
      setResults(out);
      setBusy(false);
    }
    if (out.some((r) => r.kind === "added")) onImported();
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
          accept=".fit,.gpx,.tcx,application/gpx+xml,application/vnd.garmin.tcx+xml,application/vnd.ant.fit"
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
        {t("journal.import.hint")} {t("journal.sync")}
      </p>
      {/* Postęp i udane wpisy: uprzejmy komunikat. Błędy są osobno (role="alert"), nigdy wewnątrz regionu aria-live. */}
      <div aria-live="polite" className="flex flex-col gap-2 empty:hidden">
        {busy ? <p className="text-sm text-muted">{t("journal.import.reading")}</p> : null}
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
