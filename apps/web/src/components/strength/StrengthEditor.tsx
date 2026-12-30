"use client";

import { useEffect, useRef, useState } from "react";
import { buildBlock, insertBlock, removeBlock, type StrengthBlock } from "@wydolni/core/strength-blocks";
import { moveId, parsePastedRows, setsToNumber } from "@wydolni/core/strength-paste";
import { nextProgramTitle } from "@wydolni/core/strength-program-title";
import { removeWeek, type WeekRemovalSession } from "@wydolni/core/strength-week";
import type { StrengthProgram } from "@wydolni/core/strength";
import { matchExercise, suggestExercises } from "@wydolni/core/strength-catalog";
import { findLibraryEntry, suggestFromLibrary, type LibraryEntry } from "@wydolni/core/strength-library";
import type { LoadedProgram } from "@wydolni/data/strength";
import { t } from "@wydolni/ui-tokens/i18n";
import { useLocalData } from "@/components/plan/data";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { Field } from "@/components/ui/Field";
import { SectionTitle } from "@/components/ui/SectionTitle";
import { linkedPlan, strengthRepo } from "./data";
import type { EditorScope, EditorSource } from "./editorSource";
import { AccessoryBlock } from "./AccessoryBlock";
import { ExerciseLibrary } from "./ExerciseLibrary";
import { LibraryPicker, type PickedExercise } from "./LibraryPicker";
import { StrengthExportButton } from "./StrengthExportButton";
import { StrengthImport } from "./StrengthImport";
import { StrengthPrintButton, StrengthPrintWeek } from "./StrengthPrintWeek";
import { StrengthBlocks } from "./StrengthBlocks";
import { READY_PLANS_HREF } from "./StrengthModuleHint";
import { StrengthRow, type ExerciseSuggestion, type RowPatch } from "./StrengthRow";
import { useStrengthBlocks } from "./useStrengthBlocks";

interface Loaded {
  programs: StrengthProgram[];
  program: LoadedProgram | null;
  names: string[];
  library: LibraryEntry[];
}

const SUGGESTION_LIMIT = 8;

/** Own library first (it has the videos), then names already used in plans, then the app catalog. */
export function exerciseSuggestions(query: string, library: readonly LibraryEntry[], names: readonly string[]): ExerciseSuggestion[] {
  const out: ExerciseSuggestion[] = [];
  const seen = new Set<string>();
  const add = (s: ExerciseSuggestion) => {
    const id = s.name.toLowerCase();
    if (seen.has(id) || (s.catalogKey !== null && seen.has(s.catalogKey)) || out.length >= SUGGESTION_LIMIT) return;
    seen.add(id);
    if (s.catalogKey !== null) seen.add(s.catalogKey);
    out.push(s);
  };
  for (const e of suggestFromLibrary(query, library, 4)) add({ name: e.name, catalogKey: e.catalogKey, videoUrl: e.videoUrl, detail: e.group });
  const used = names.map((name) => ({ name, videoUrl: "", group: "", catalogKey: matchExercise(name)?.key ?? null }));
  for (const e of suggestFromLibrary(query, used, 3)) add({ name: e.name, catalogKey: e.catalogKey, videoUrl: "", detail: "" });
  for (const e of suggestExercises(query, SUGGESTION_LIMIT)) {
    add({ name: e.namePl, catalogKey: e.key, videoUrl: findLibraryEntry(library, e.namePl, e.key)?.videoUrl ?? "", detail: e.nameEn });
  }
  return out;
}

/** Catalog key and, for a row without a video, the video from the own library — for typed or pasted names. */
function enrich(exercise: string, currentVideo: string, library: readonly LibraryEntry[]): { catalog_key: string | null; video_url?: string } {
  const key = matchExercise(exercise)?.key ?? null;
  const entry = findLibraryEntry(library, exercise, key);
  const catalog_key = key ?? entry?.catalogKey ?? null;
  return currentVideo.trim() === "" && entry && entry.videoUrl !== "" ? { catalog_key, video_url: entry.videoUrl } : { catalog_key };
}

async function loadAll(repo: EditorSource, programId: string | null): Promise<Loaded> {
  const programs = await repo.listPrograms();
  const id = programs.find((p) => p.id === programId)?.id ?? programs[0]?.id ?? null;
  const program = id ? await repo.load(id) : null;
  const names = new Set<string>();
  for (const e of await repo.history()) names.add(e.exercise);
  for (const s of program?.sessions ?? []) for (const i of s.items) names.add(i.prescription.exercise);
  const library = await strengthRepo().library();
  return { programs, program, names: [...names].filter(Boolean).sort((a, b) => a.localeCompare(b, "pl")), library };
}

/** Plan editor. Without `scope` it edits the own plan; with one it edits a linked athlete's plan (coach, `strength_write`). */
export function StrengthEditor({ scope }: { scope?: EditorScope } = {}) {
  const repo: EditorSource = scope?.source ?? strengthRepo();
  const scoped = scope !== undefined;
  const [programId, setProgramId] = useState<string | null>(null);
  const [week, setWeek] = useState(1);
  const [imported, setImported] = useState("");
  const { data, error, reload } = useLocalData(() => loadAll(repo, programId ?? linkedPlan()), programId ?? "");
  if (error) {
    return (
      <Card>
        <p className="text-md text-ink">{t("strength.coach.loadError")}</p>
        <Button className="mt-3" onClick={reload}>{t("strength.coach.retry")}</Button>
      </Card>
    );
  }
  if (data === null) return <p className="text-md text-muted">{t("strength.coach.loading")}</p>;
  if (data.program === null) return <CreateProgram repo={repo} scoped={scoped} onCreated={(id) => { setProgramId(id); reload(); }} />;
  return (
    <ProgramView
      key={data.program.program.id}
      repo={repo}
      scoped={scoped}
      loaded={data.program}
      programs={data.programs}
      names={data.names}
      library={data.library}
      week={week}
      setWeek={setWeek}
      pick={(id, importedTitle) => { setProgramId(id); setWeek(1); setImported(importedTitle ?? ""); }}
      imported={imported}
      reload={reload}
    />
  );
}

function CreateProgram({ repo, scoped, onCreated }: { repo: EditorSource; scoped: boolean; onCreated: (id: string) => void }) {
  const [title, setTitle] = useState("");
  const [denied, setDenied] = useState(false);
  async function create() {
    const name = title.trim();
    if (name === "") return;
    try {
      const row = await repo.createProgram({ title: name, weeks: 1 });
      await repo.addSession(row.id, 1, "A");
      onCreated(row.id);
    } catch {
      setDenied(true);
    }
  }
  return (
    <div className="flex flex-col gap-4">
      <EmptyState icon="plan" title={t("strength.coach.emptyTitle")} text={t("strength.coach.emptyText")} variant="page" action={scoped ? undefined : <ButtonLink href={READY_PLANS_HREF} variant="secondary">{t("strength.ready.pick")}</ButtonLink>} />
      <Card>
        <form
          className="flex flex-col gap-3 sm:flex-row sm:items-end"
          onSubmit={(e) => { e.preventDefault(); void create(); }}
        >
          <Field className="sm:flex-1" label={t("strength.coach.programTitle")} placeholder={t("strength.coach.programPlaceholder")} value={title} onChange={(e) => setTitle(e.target.value)} />
          <Button type="submit" disabled={title.trim() === ""}>{t("strength.coach.programCreate")}</Button>
        </form>
      </Card>
      {denied ? <p role="alert" className="text-md text-bad">{t("strength.coach.saveDenied")}</p> : null}
      {scoped ? null : <StrengthImport onImported={onCreated} />}
    </div>
  );
}

function ProgramView({
  repo, scoped, loaded, programs, names, library, week, setWeek, pick, imported, reload,
}: {
  repo: EditorSource;
  scoped: boolean;
  loaded: LoadedProgram;
  programs: StrengthProgram[];
  names: string[];
  library: LibraryEntry[];
  week: number;
  setWeek: (n: number) => void;
  pick: (id: string, importedTitle?: string) => void;
  imported: string;
  reload: () => void;
}) {
  const programId = loaded.program.id;
  const executionHref = scoped ? `/app/trener/podopieczni/${loaded.program.athleteId}/silownia` : "/app/trener/silowy/wykonanie";
  const maxWeek = Math.max(loaded.program.weeks, ...loaded.sessions.map((s) => s.session.week), ...loaded.accessory.map((s) => s.session.week));
  const current = Math.min(week, maxWeek);
  const sessions = loaded.sessions.filter((s) => s.session.week === current);
  const accessory = loaded.accessory.find((s) => s.session.week === current) ?? null;
  const importedRef = useRef<HTMLParagraphElement>(null);
  const [notice, setNotice] = useState("");
  /** The row just added with "Dodaj ćwiczenie": it takes the focus. */
  const [added, setAdded] = useState<{ id: string; n: number } | null>(null);
  const [copying, setCopying] = useState(false);
  const [addReps, setAddReps] = useState("");
  const [addKg, setAddKg] = useState("");
  const [picking, setPicking] = useState<string | null>(null);
  const [removing, setRemoving] = useState<{ id: string; label: string } | null>(null);
  const [removingWeek, setRemovingWeek] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const { blocks, save: saveBlocks } = useStrengthBlocks();
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const removal = removeWeek(
    loaded.program.weeks,
    [...loaded.sessions.map((s) => ({ s, accessory: false })), ...loaded.accessory.map((s) => ({ s, accessory: true }))].map(
      ({ s, accessory }): WeekRemovalSession => ({
        id: s.session.id,
        week: s.session.week,
        exerciseCount: s.items.length,
        hasLogs: s.items.some((i) => i.log !== null),
        accessory,
      }),
    ),
    current,
  );

  useEffect(() => {
    if (imported !== "") importedRef.current?.focus();
  }, [imported]);

  useEffect(() => {
    if (notice === "") return;
    const timer = window.setTimeout(() => setNotice(""), 4000);
    return () => window.clearTimeout(timer);
  }, [notice]);

  /** Runs a write; a refusal (revoked link, read-only link) becomes a message, never an exception. Always reloads. */
  async function run(action: () => Promise<unknown>) {
    try {
      await action();
    } catch {
      setNotice(t("strength.coach.saveDenied"));
    }
    reload();
  }

  /** A coach cannot remove what the athlete has already logged (the database keeps it): say that, do not ask or try. */
  function keptForAthlete(items: LoadedProgram["sessions"][number]["items"]): boolean {
    if (!scoped || !items.some((i) => i.log !== null)) return false;
    setNotice(t("strength.coach.removeLogged"));
    return true;
  }

  async function addRow(sessionId: string) {
    await run(async () => {
      const { id } = await repo.addPrescription(sessionId, { exercise: "" });
      setAdded((old) => ({ id, n: (old?.n ?? 0) + 1 }));
    });
  }

  async function addWeek() {
    const next = maxWeek + 1;
    await run(async () => {
      await repo.updateProgram(programId, { weeks: next });
      await repo.addSession(programId, next, "A");
      setWeek(next);
    });
  }

  async function deleteWeek() {
    await run(async () => {
      for (const id of removal.removeSessionIds) await repo.removeSession(id);
      for (const r of removal.renumber) await repo.updateSession(r.id, { week: r.week });
      await repo.updateProgram(programId, { weeks: removal.weeks });
      setWeek(Math.min(current, removal.weeks));
    });
  }

  async function rename() {
    const title = nextProgramTitle(newTitle, loaded.program.title);
    if (title !== null) await run(() => repo.updateProgram(programId, { title }));
    setRenaming(false);
  }

  async function copyWeek() {
    const next = maxWeek + 1;
    const reps = Number(addReps.replace(",", "."));
    const kg = Number(addKg.replace(",", "."));
    await run(async () => {
      await repo.updateProgram(programId, { weeks: next });
      await repo.copyWeek(programId, current, next, {
        addReps: Number.isFinite(reps) && reps !== 0 ? reps : undefined,
        addKg: Number.isFinite(kg) && kg !== 0 ? kg : undefined,
      });
      setCopying(false);
      setAddReps("");
      setAddKg("");
      setWeek(next);
    });
  }

  function onPatch(id: string, patch: RowPatch) {
    const { exercise, ...rest } = patch;
    if (exercise === undefined) {
      void run(() => repo.updatePrescription(id, rest));
      return;
    }
    const rx = loaded.sessions.flatMap((s) => s.items).find((i) => i.prescription.id === id)?.prescription;
    const linked = "catalog_key" in rest ? {} : enrich(exercise, rest.video_url ?? rx?.videoUrl ?? "", library);
    void run(() => repo.updatePrescription(id, { ...linked, ...rest, exercise }));
  }

  async function paste(sessionId: string, rowId: string, text: string) {
    const rows = parsePastedRows(text);
    if (rows.length === 0) return;
    const items = loaded.sessions.find((s) => s.session.id === sessionId)?.items ?? [];
    const target = items.find((i) => i.prescription.id === rowId)?.prescription;
    const fillTarget = target !== undefined && target.exercise.trim() === "";
    await run(async () => {
    for (const [i, r] of rows.entries()) {
      const input = {
        exercise: r.exercise, reps_text: r.repsText, sets: setsToNumber(r.sets), rir: r.rir, tempo: r.tempo,
        rest_text: r.restText, load_text: r.loadText, coach_comment: r.coachComment, video_url: r.videoUrl,
        ...enrich(r.exercise, r.videoUrl, library),
      };
      if (i === 0 && fillTarget) await repo.updatePrescription(rowId, input);
      else await repo.addPrescription(sessionId, input);
    }
    setNotice(t("strength.coach.pasted", { count: rows.length }));
    });
  }

  async function addPicked(sessionId: string, label: string, list: readonly PickedExercise[]) {
    await run(async () => {
      for (const e of list) {
        await repo.addPrescription(sessionId, { exercise: e.name, catalog_key: e.catalogKey, video_url: e.videoUrl });
      }
      setPicking(null);
      setNotice(t("strength.picker.added", { label, count: list.length }));
    });
  }

  async function move(sessionId: string, rowId: string, delta: -1 | 1) {
    const ids = (loaded.sessions.find((s) => s.session.id === sessionId)?.items ?? []).map((i) => i.prescription.id);
    const next = moveId(ids, rowId, delta);
    if (next === ids) return;
    await run(() => repo.reorder(sessionId, [...next]));
  }

  /** A spreadsheet-style row copy: the same prescription (no athlete records), placed right under the original. */
  async function duplicate(sessionId: string, rowId: string) {
    const items = loaded.sessions.find((s) => s.session.id === sessionId)?.items ?? [];
    const src = items.find((i) => i.prescription.id === rowId)?.prescription;
    if (!src) return;
    await run(async () => {
      const copy = await repo.addPrescription(sessionId, {
        exercise: src.exercise, catalog_key: src.catalogKey ?? undefined, reps_text: src.repsText, sets: src.sets ?? undefined,
        rir: src.rir, tempo: src.tempo, rest_text: src.restText, load_text: src.loadText,
        coach_comment: src.coachComment, video_url: src.videoUrl, optional: src.optional,
      });
      const ids = items.map((i) => i.prescription.id);
      ids.splice(ids.indexOf(rowId) + 1, 0, copy.id);
      await repo.reorder(sessionId, ids);
    });
  }

  function selectRow(id: string, on: boolean) {
    setSelected((cur) => {
      const next = new Set(cur);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  /** Saves the ticked rows of one training as a block (device-local). Returns a message on a problem, else null. */
  function saveBlock(sessionId: string, name: string): string | null {
    const rows = (loaded.sessions.find((s) => s.session.id === sessionId)?.items ?? [])
      .map((i) => i.prescription)
      .filter((rx) => selected.has(rx.id));
    const built = buildBlock(name, rows, blocks, () => crypto.randomUUID());
    if (!built.ok) return t(built.error === "empty_name" ? "strength.coach.blockEmptyName" : "strength.coach.blockNoRows");
    saveBlocks([...blocks, built.block]);
    setSelected(new Set());
    setNotice(t("strength.coach.blockSaved", { name: built.block.name, count: built.block.rows.length }));
    return null;
  }

  /** Inserts a block at `index` (0 = first) in one step: rows are added, then the order is stored once. */
  async function insertSavedBlock(sessionId: string, label: string, block: StrengthBlock, index: number) {
    const items = (loaded.sessions.find((s) => s.session.id === sessionId)?.items ?? []).map((i) => i.prescription);
    const plan = insertBlock(block, sessionId, items, index, () => crypto.randomUUID());
    await run(async () => {
      const created = new Map<string, string>();
      for (const rx of plan.inserted) {
        const row = await repo.addPrescription(sessionId, {
          exercise: rx.exercise, catalog_key: rx.catalogKey ?? undefined, reps_text: rx.repsText, sets: rx.sets ?? undefined,
          rir: rx.rir, tempo: rx.tempo, rest_text: rx.restText, load_text: rx.loadText,
          coach_comment: rx.coachComment, video_url: rx.videoUrl, optional: rx.optional,
        });
        created.set(rx.id, row.id);
      }
      const order = [...items.map((rx) => ({ id: rx.id, position: plan.moved.find((m) => m.id === rx.id)?.position ?? rx.position })),
        ...plan.inserted.map((rx) => ({ id: created.get(rx.id) ?? rx.id, position: rx.position }))]
        .sort((a, b) => a.position - b.position).map((x) => x.id);
      await repo.reorder(sessionId, order);
      setNotice(t("strength.coach.blockInserted", { name: block.name, count: block.rows.length, label }));
    });
  }

  function deleteBlock(block: StrengthBlock) {
    saveBlocks(removeBlock(blocks, block.id));
    setNotice(t("strength.coach.blockRemoved", { name: block.name }));
  }

  const nextLabel = (): string => {
    const used = new Set(sessions.map((s) => s.session.label));
    for (let c = 65; c < 91; c++) if (!used.has(String.fromCharCode(c))) return String.fromCharCode(c);
    return String(sessions.length + 1);
  };

  return (
    <div className="flex flex-col gap-4">
      {programs.length > 1 ? (
        <div role="group" aria-label={t("strength.coach.programs")} className="flex flex-wrap gap-2">
          {programs.map((p) => (
            <Button key={p.id} size="sm" variant={p.id === programId ? "primary" : "secondary"} aria-pressed={p.id === programId} onClick={() => pick(p.id)}>
              {p.title}
            </Button>
          ))}
        </div>
      ) : null}
      {imported !== "" ? (
        <p ref={importedRef} tabIndex={-1} role="status" className="text-md font-medium text-ink">{t("strength.import.saved", { title: imported })}</p>
      ) : null}
      <p className="text-sm text-muted">{scoped ? t("strength.coach.athleteScoped") : t("strength.coach.selfCoached")}</p>
      <ExerciseLibrary entries={library} onChanged={reload} />

      <div role="group" aria-label={t("strength.coach.weeks")} className="flex flex-wrap items-center gap-2">
        {Array.from({ length: maxWeek }, (_, i) => i + 1).map((n) => (
          <Button key={n} size="sm" variant={n === current ? "primary" : "secondary"} aria-pressed={n === current} onClick={() => setWeek(n)}>
            {t("strength.coach.week", { n })}
          </Button>
        ))}
        <Button size="sm" variant="ghost" onClick={() => void addWeek()}>{t("strength.coach.addWeek")}</Button>
        <Button size="sm" variant="ghost" onClick={() => setCopying((v) => !v)} aria-expanded={copying}>{t("strength.coach.copyWeek")}</Button>
        <Button size="sm" variant="ghost" disabled={removal.blocked} aria-describedby={removal.hasLogs ? "remove-week-blocked" : undefined} onClick={() => setRemovingWeek(true)}>
          {t("strength.coach.removeWeek")}
        </Button>
        <Button size="sm" variant="ghost" onClick={() => { setNewTitle(loaded.program.title); setRenaming((v) => !v); }} aria-expanded={renaming}>{t("strength.coach.rename")}</Button>
        <StrengthPrintButton label={t("strength.coach.print")} />
        <ButtonLink size="sm" variant="ghost" href={executionHref}>{t("strength.execution.entryAction")}</ButtonLink>
        <StrengthExportButton loaded={loaded} />
      </div>

      {renaming ? (
        <form className="flex flex-col gap-3 sm:flex-row sm:items-end" onSubmit={(e) => { e.preventDefault(); void rename(); }}>
          <Field className="sm:flex-1" label={t("strength.coach.programTitle")} value={newTitle} maxLength={80} onChange={(e) => setNewTitle(e.target.value)} />
          <Button type="submit" disabled={nextProgramTitle(newTitle, loaded.program.title) === null}>{t("strength.coach.renameSave")}</Button>
        </form>
      ) : null}

      {removal.hasLogs ? <p id="remove-week-blocked" className="text-sm text-muted">{t("strength.coach.removeWeekBlocked", { n: current })}</p> : null}

      {copying ? (
        <Card>
          <SectionTitle note={t("strength.coach.copyWeekHint")}>{t("strength.coach.copyWeekTitle", { n: current })}</SectionTitle>
          <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-end">
            <Field numeric inputMode="decimal" label={t("strength.coach.addReps")} value={addReps} onChange={(e) => setAddReps(e.target.value)} />
            <Field numeric inputMode="decimal" label={t("strength.coach.addKg")} value={addKg} onChange={(e) => setAddKg(e.target.value)} />
            <Button onClick={() => void copyWeek()}>{t("strength.coach.copyConfirm", { n: maxWeek + 1 })}</Button>
          </div>
        </Card>
      ) : null}

      <details className="text-sm text-muted">
        <summary className="flex min-h-11 cursor-pointer items-center font-medium text-ink">{t("strength.coach.notationHelpTitle")}</summary>
        <p>{t("strength.coach.tempoHelp")} {t("strength.coach.repsHelp")} {t("strength.coach.restHelp")} {t("strength.coach.keyboardHelp")}</p>
      </details>
      <p className="text-sm text-muted">{t("strength.coach.pasteHint")}</p>
      <p role="status" className="min-h-5 text-sm text-ink">{notice}</p>

      {sessions.map(({ session, items }) => (
        <Card key={session.id}>
          <SectionTitle
            size="lg"
            action={
              <div className="flex gap-1">
                <Button size="sm" variant="ghost" onClick={() => void run(() => repo.copySession(session.id, nextLabel()))}>{t("strength.coach.copySession")}</Button>
                <Button size="sm" variant="ghost" onClick={() => { if (!keptForAthlete(items)) setRemoving({ id: session.id, label: session.label }); }}>{t("strength.coach.removeSession")}</Button>
              </div>
            }
          >
            {t("strength.coach.sessionLabel", { label: session.label })}
          </SectionTitle>
          <div className="mt-2 max-w-60">
            <Field
              label={t("strength.coach.sessionDate")}
              hint={t("strength.coach.sessionDateHint")}
              type="date"
              numeric
              value={session.plannedOn ?? ""}
              onChange={(e) => void run(() => repo.updateSession(session.id, { planned_on: e.target.value === "" ? null : e.target.value }))}
            />
          </div>
          {items.length === 0 ? <p className="mt-2 text-sm text-muted">{t("strength.coach.emptySession")}</p> : null}
          <ul className="mt-2 flex flex-col gap-3 lg:gap-0" data-grid>
            {items.map(({ prescription }, i) => (
              <StrengthRow
                key={prescription.id}
                rx={prescription}
                index={i}
                last={i === items.length - 1}
                suggest={(q) => exerciseSuggestions(q, library, names)}
                onPatch={onPatch}
                onPaste={(rowId, text) => void paste(session.id, rowId, text)}
                onMove={(rowId, d) => void move(session.id, rowId, d)}
                onDuplicate={(rowId) => void duplicate(session.id, rowId)}
                selected={selected.has(prescription.id)}
                onSelect={selectRow}
                onRemove={(rowId) => { if (!keptForAthlete(items.filter((x) => x.prescription.id === rowId))) void run(() => repo.removePrescription(rowId)); }}
                focusKey={added?.id === prescription.id ? added.n : 0}
              />
            ))}
          </ul>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button variant="secondary" size="sm" onClick={() => void addRow(session.id)}>
              {t("strength.coach.addRow")}
            </Button>
            <Button
              variant="secondary"
              size="sm"
              aria-expanded={picking === session.id}
              onClick={() => setPicking((id) => (id === session.id ? null : session.id))}
            >
              {t("strength.picker.open")}
            </Button>
          </div>
          <StrengthBlocks
            selectedCount={items.filter((i) => selected.has(i.prescription.id)).length}
            rowCount={items.length}
            blocks={blocks}
            onSave={(name) => saveBlock(session.id, name)}
            onInsert={(block, index) => void insertSavedBlock(session.id, session.label, block, index)}
            onRemove={deleteBlock}
          />
          {picking === session.id ? (
            <LibraryPicker
              label={session.label}
              library={library}
              onClose={() => setPicking(null)}
              onAdd={(list) => void addPicked(session.id, session.label, list)}
            />
          ) : null}
        </Card>
      ))}

      <div>
        <Button variant="secondary" onClick={() => void run(() => repo.addSession(programId, current, nextLabel()))}>{t("strength.coach.addSession")}</Button>
      </div>

      {scoped ? null : (
        <details className="rounded-lg border border-line p-3">
          <summary className="min-h-11 cursor-pointer py-2 text-md font-medium text-ink">{t("strength.import.open")}</summary>
          <div className="mt-2">
            <StrengthImport onImported={pick} />
          </div>
        </details>
      )}

      <AccessoryBlock key={`acc-${current}`} repo={repo} programId={programId} week={current} block={accessory} reload={reload} />

      <StrengthPrintWeek title={loaded.program.title} week={current} sessions={sessions} accessory={accessory} />

      <ConfirmDialog
        open={removingWeek}
        message={t("strength.coach.removeWeekConfirm", { n: current, sessions: removal.sessionCount, exercises: removal.exerciseCount })}
        confirmLabel={t("strength.coach.removeConfirmYes")}
        onCancel={() => setRemovingWeek(false)}
        onConfirm={() => {
          setRemovingWeek(false);
          if (!removal.blocked) void deleteWeek();
        }}
      />
      <ConfirmDialog
        open={removing !== null}
        message={t("strength.coach.removeSessionConfirm", { label: removing?.label ?? "" })}
        confirmLabel={t("strength.coach.removeConfirmYes")}
        onCancel={() => setRemoving(null)}
        onConfirm={() => {
          const id = removing?.id;
          setRemoving(null);
          if (id) void run(() => repo.removeSession(id));
        }}
      />
    </div>
  );
}
