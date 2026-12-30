"use client";

import { useRef, useState } from "react";
import type { StrengthExercise } from "@wydolni/core/strength-catalog";
import type { ExerciseHistoryEntry } from "@wydolni/core/strength";
import { exerciseHistory } from "@wydolni/core/strength-history";
import { exerciseInstructions } from "@wydolni/core/strength-instructions";
import { findLibraryEntry, type LibraryEntry } from "@wydolni/core/strength-library";
import { safeVideoUrl } from "@wydolni/core/strength-paste";
import { pickSession } from "@wydolni/core/strength-session";
import { isCoachProgram, type LoadedProgram } from "@wydolni/data/strength";
import { t } from "@wydolni/ui-tokens/i18n";
import { useLocalData } from "@/components/plan/data";
import { dayLabel } from "@/components/plan/format";
import { Loading } from "@/components/plan/ui";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ExternalLink } from "@/components/ui/ExternalLink";
import { Field } from "@/components/ui/Field";
import { SaveError } from "@/components/ui/SaveError";
import { SectionTitle } from "@/components/ui/SectionTitle";
import { Select } from "@/components/ui/Select";
import { TextButton } from "@/components/ui/StepButton";
import { useSave } from "@/components/ui/useSave";
import { strengthRepo } from "./data";
import { equipmentLabel, muscleLabel, otherNames } from "./exercise-labels";
import { ExerciseHistoryView } from "./ExerciseHistory";
import { ExerciseHowTo } from "./ExerciseHowTo";
import { READY_PLANS_HREF, StrengthModuleGate } from "./StrengthModuleHint";

const EDITOR_HREF = "/app/trener/silowy";

interface Loaded {
  library: LibraryEntry[];
  history: ExerciseHistoryEntry[];
  /** Plans the user wrote; a coach's plan is the coach's to change. */
  own: LoadedProgram[];
  coached: boolean;
}

async function load(): Promise<Loaded> {
  const repo = strengthRepo();
  const [library, history, programs] = await Promise.all([repo.library(), repo.history(), repo.listPrograms()]);
  const own = await Promise.all(programs.filter((p) => !isCoachProgram(p)).map((p) => repo.load(p.id)));
  return { library, history, own: own.filter((p) => p !== null), coached: programs.some(isCoachProgram) };
}

/** One exercise of the catalogue: what it is, the user's film, "add to my plan" and the user's own results. */
export function ExerciseDetail({ exercise }: { exercise: StrengthExercise }) {
  const { data, today, error, reload } = useLocalData(load);
  const target = { exercise: exercise.namePl, catalogKey: exercise.key };
  const film = data ? findLibraryEntry(data.library, exercise.namePl, exercise.key) : null;
  const howTo = exerciseInstructions(exercise.key);
  return (
    <StrengthModuleGate>
      <div className="grid items-start gap-4 wide:grid-cols-2">
        <Card>
          <ExerciseFacts exercise={exercise} />
          {howTo ? <ExerciseHowTo text={howTo} /> : null}
          {data ? <ExerciseFilm exercise={exercise} entry={film} onSaved={reload} /> : null}
        </Card>
        {data === null || today === null ? (
          <Card>
            <Loading text={t("strength.browse.loading")} error={error} onRetry={reload} />
          </Card>
        ) : (
          <div className="flex min-w-0 flex-col gap-4">
            <AddToPlan exercise={exercise} videoUrl={safeVideoUrl(film?.videoUrl ?? "") ?? ""} own={data.own} coached={data.coached} today={today} onChanged={reload} />
            <Card className="flex flex-col gap-3">
              <SectionTitle>{t("strength.athlete.history")}</SectionTitle>
              <ExerciseHistoryView points={exerciseHistory(data.history, target)} history={data.history} target={target} />
            </Card>
          </div>
        )}
      </div>
    </StrengthModuleGate>
  );
}

function ExerciseFacts({ exercise }: { exercise: StrengthExercise }) {
  const muscle = muscleLabel(exercise);
  const names = otherNames(exercise);
  const facts: Array<[string, string]> = [
    ...(muscle ? [[t("strength.browse.muscle"), muscle] as [string, string]] : []),
    [t("strength.browse.equipment"), equipmentLabel(exercise)],
    [t("strength.browse.category"), t(`strength.browse.categories.${exercise.category}`)],
    [t("strength.browse.sides"), t(exercise.unilateral ? "strength.browse.oneSided" : "strength.browse.bothSides")],
    ...(names.length > 0 ? [[t("strength.browse.otherNames"), names.join(", ")] as [string, string]] : []),
  ];
  return (
    <dl className="flex flex-col gap-3">
      {facts.map(([label, value]) => (
        <div key={label} className="flex flex-col gap-0.5">
          <dt className="text-sm text-muted">{label}</dt>
          <dd className="text-md text-ink [overflow-wrap:anywhere]">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** The film from "Moje ćwiczenia i filmy" — the same entry the plan editor would fill in — or a quiet way to add one. */
function ExerciseFilm({ exercise, entry, onSaved }: { exercise: StrengthExercise; entry: LibraryEntry | null; onSaved: () => void }) {
  const saving = useSave();
  const [draft, setDraft] = useState<string | null>(null);
  const [invalid, setInvalid] = useState(false);
  const [saved, setSaved] = useState(false);
  /** Set once the form was open: closing it puts the focus back on the button that opened it. */
  const [opened, setOpened] = useState(false);
  const link = safeVideoUrl(entry?.videoUrl ?? "");

  async function save() {
    const videoUrl = safeVideoUrl(draft ?? "");
    if (videoUrl === null) {
      setInvalid(true);
      return;
    }
    const row = { name: entry?.name ?? exercise.namePl, group: entry?.group ?? "", videoUrl, catalogKey: exercise.key };
    if (!(await saving.run(() => strengthRepo().importLibrary([row])))) return;
    setDraft(null);
    setSaved(true);
    onSaved();
  }

  return (
    <div className="mt-4 flex flex-col gap-2 border-t border-line pt-4">
      <SectionTitle>{t("strength.browse.film")}</SectionTitle>
      {draft === null ? (
        <div className="flex flex-wrap items-center gap-x-4">
          {link ? (
            <ExternalLink href={link} className="inline-flex min-h-11 items-center text-md font-semibold text-accent underline">
              {t("strength.browse.filmOpen")}
            </ExternalLink>
          ) : (
            <p className="text-md text-muted">{t("strength.browse.filmNone")}</p>
          )}
          <TextButton
            tone="muted"
            autoFocus={opened}
            onClick={() => { setDraft(link ?? ""); setInvalid(false); setSaved(false); setOpened(true); }}
          >
            {t(link ? "strength.browse.filmChange" : "strength.browse.filmAdd")}
          </TextButton>
        </div>
      ) : (
        <form noValidate className="flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); void save(); }}>
          <Field
            autoFocus
            type="url"
            inputMode="url"
            autoComplete="off"
            label={t("strength.browse.filmLabel")}
            hint={t("strength.browse.filmHint")}
            error={invalid ? t("strength.browse.filmInvalid") : undefined}
            value={draft}
            onChange={(e) => { setDraft(e.target.value); setInvalid(false); }}
          />
          <div className="flex flex-wrap gap-2">
            <Button type="submit" variant="secondary" loading={saving.busy}>{t("strength.browse.filmSave")}</Button>
            <Button variant="ghost" onClick={() => setDraft(null)}>{t("strength.browse.filmCancel")}</Button>
          </div>
          <SaveError show={saving.error} />
        </form>
      )}
      <p role="status" className="text-sm text-ok empty:-mt-2">{saved ? t("strength.browse.filmSaved") : ""}</p>
    </div>
  );
}

type Outcome = { kind: "added"; id: string; session: string } | { kind: "undone" } | { kind: "logged" };

function AddToPlan({
  exercise, videoUrl, own, coached, today, onChanged,
}: {
  exercise: StrengthExercise;
  videoUrl: string;
  own: readonly LoadedProgram[];
  coached: boolean;
  today: string;
  onChanged: () => void;
}) {
  const saving = useSave();
  const [chosen, setChosen] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const statusRef = useRef<HTMLParagraphElement>(null);
  const programs = own.filter((p) => p.sessions.length > 0);
  const sessions = programs.flatMap((p) => p.sessions.map((s) => s.session));
  // The session the strength screen would open: today's, else the first unfinished one of the first plan.
  const session = sessions.find((s) => s.id === chosen) ?? pickSession(programs[0]?.sessions ?? [], today)?.session ?? null;

  const name = (s: { week: number; label: string }) => t("strength.browse.addOption", { week: s.week, label: s.label });

  if (session === null) {
    const text = own.length > 0 ? "strength.browse.addNoSession" : coached ? "strength.browse.addCoachPlan" : "strength.browse.addNoPlan";
    return (
      <Card className="flex flex-col items-start gap-3">
        <SectionTitle>{t("strength.browse.add")}</SectionTitle>
        <p className="text-md text-muted">{t(text)}</p>
        {own.length > 0 ? (
          <ButtonLink href={EDITOR_HREF} variant="secondary">{t("strength.browse.addOpenPlan")}</ButtonLink>
        ) : coached ? null : (
          <div className="flex flex-wrap gap-2">
            <ButtonLink href={READY_PLANS_HREF}>{t("strength.ready.pick")}</ButtonLink>
            <ButtonLink href={EDITOR_HREF} variant="secondary">{t("strength.athlete.emptyAction")}</ButtonLink>
          </div>
        )}
      </Card>
    );
  }

  async function add(to: { id: string; week: number; label: string }) {
    let id = "";
    const ok = await saving.run(async () => {
      id = (await strengthRepo().addPrescription(to.id, { exercise: exercise.namePl, catalog_key: exercise.key, video_url: videoUrl })).id;
    });
    if (!ok) return;
    setOutcome({ kind: "added", id, session: name(to) });
    onChanged();
  }

  /** Taking the exercise out also deletes its records, so once a set is logged (another tab, a return here) it stays. */
  async function undo(id: string) {
    let logged = false;
    const ok = await saving.run(async () => {
      const repo = strengthRepo();
      logged = (await repo.history()).some((h) => h.log.prescriptionId === id);
      if (!logged) await repo.removePrescription(id);
    });
    if (!ok) return;
    setOutcome({ kind: logged ? "logged" : "undone" });
    statusRef.current?.focus(); // the button that had the focus is gone
    onChanged();
  }

  return (
    <Card className="flex flex-col gap-3">
      <SectionTitle>{t("strength.browse.add")}</SectionTitle>
      <form className="flex flex-col gap-3 sm:flex-row sm:items-end" onSubmit={(e) => { e.preventDefault(); void add(session); }}>
        <Select className="min-w-0 sm:flex-1" label={t("strength.browse.addSession")} value={session.id} onChange={(e) => setChosen(e.target.value)}>
          {programs.map((p) => (
            <optgroup key={p.program.id} label={p.program.title}>
              {p.sessions.map(({ session: s }) => (
                <option key={s.id} value={s.id}>
                  {s.plannedOn ? t("strength.browse.addDate", { session: name(s), date: dayLabel(s.plannedOn) }) : name(s)}
                </option>
              ))}
            </optgroup>
          ))}
        </Select>
        <Button type="submit" loading={saving.busy}>{t("strength.browse.addButton")}</Button>
      </form>
      <SaveError show={saving.error} />
      <p ref={statusRef} role="status" tabIndex={-1} className="text-md text-ink empty:-mt-3">
        {outcome === null
          ? ""
          : outcome.kind === "added"
            ? t("strength.browse.added", { session: outcome.session })
            : t(outcome.kind === "logged" ? "strength.browse.addUndoLogged" : "strength.browse.addUndone")}
      </p>
      {outcome?.kind === "added" ? (
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" disabled={saving.busy} onClick={() => void undo(outcome.id)}>{t("strength.browse.addUndo")}</Button>
          <ButtonLink href={EDITOR_HREF} variant="ghost">{t("strength.browse.addOpenPlan")}</ButtonLink>
        </div>
      ) : null}
    </Card>
  );
}
