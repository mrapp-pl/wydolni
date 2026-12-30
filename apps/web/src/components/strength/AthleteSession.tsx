"use client";

import { useEffect, useRef, useState } from "react";
import { formatDuration } from "@wydolni/core/time";
import { formatKg, formatLoad, formatPrescription } from "@wydolni/core/strength-notation";
import { countUnseenReplies, isReplyUnseen, markRepliesSeen, type SeenReplies } from "@wydolni/core/strength-reply";
import { lastTime, type ExerciseHistoryEntry, type PlannedSet, type StrengthExerciseLog, type StrengthPrescription, type StrengthProgram, type StrengthSetLog } from "@wydolni/core/strength";
import { parseDecimalInRange } from "@wydolni/core/calculators";
import { linkedDay } from "@wydolni/core/calendar";
import {
  isAsPlanned,
  pickSession,
  restAfterSlot,
  sessionProgress,
  setSlots,
  slotLog,
  statusFromSets,
  type SetSlot,
} from "@wydolni/core/strength-session";
import { isCoachProgram, openingProgramId, programForAthlete, type LoadedProgram } from "@wydolni/data/strength";
import { t } from "@wydolni/ui-tokens/i18n";
import { FromCoachLine } from "./FromCoachLine";
import { useLocalData } from "@/components/plan/data";
import { useAccount } from "@/lib/account";
import { StrengthPrintButton, StrengthPrintWeek } from "./StrengthPrintWeek";
import { StrengthCopyText } from "./StrengthCopyText";
import { sessionAsText } from "@wydolni/core/strength-session-text";
import { Badge } from "@/components/ui/Badge";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Card, CARD_SURFACE } from "@/components/ui/Card";
import { ABOVE_BOTTOM_NAV } from "@/components/ui/layout";
import { controlClass } from "@/components/ui/control";
import { EmptyState } from "@/components/ui/EmptyState";
import { ExternalLink } from "@/components/ui/ExternalLink";
import { Field } from "@/components/ui/Field";
import { FilterChip } from "@/components/ui/FilterChip";
import { LinkedText } from "@/components/ui/LinkedText";
import { Notice } from "@/components/ui/Notice";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { SaveError } from "@/components/ui/SaveError";
import { Select } from "@/components/ui/Select";
import { TextButton } from "@/components/ui/StepButton";
import { attemptSave, useSave } from "@/components/ui/useSave";
import { ExerciseHistory } from "./ExerciseHistory";
import { readSeenReplies, writeSeenReplies } from "@/lib/strength-reply-seen";
import { StrengthTonnageStrip } from "./StrengthTonnageStrip";
import { READY_PLANS_HREF } from "./StrengthModuleHint";
import { linkedPlan, strengthRepo } from "./data";

const EDITOR_HREF = "/app/trener/silowy";
const MAX = { reps: 999, distance: 10000, load: 1000, rir: 10 } as const;
const REST_STEP_S = 30;

interface Loaded {
  programs: StrengthProgram[];
  program: LoadedProgram | null;
  history: ExerciseHistoryEntry[];
}

type Item = LoadedProgram["sessions"][number]["items"][number];

async function loadAll(programId: string | null, today: string): Promise<Loaded> {
  const repo = strengthRepo();
  const programs = await repo.listPrograms();
  const id = programs.find((p) => p.id === programId)?.id ?? (await openingProgramId(repo, programs, today));
  const program = id ? await repo.load(id) : null;
  return { programs, program: program && programForAthlete(program), history: await repo.history() };
}

/** The athlete's current log of one prescription (null = nothing recorded yet). */
async function currentLog(prescriptionId: string): Promise<StrengthExerciseLog | null> {
  return (await strengthRepo().history()).find((h) => h.log.prescriptionId === prescriptionId)?.log ?? null;
}

/** After a set changes: done when every slot is ticked, partial otherwise (skipped/substituted stay as chosen). */
async function syncStatus(rx: StrengthPrescription): Promise<void> {
  const repo = strengthRepo();
  const log = await currentLog(rx.id);
  const sets = log?.sets ?? [];
  if (log !== null && (log.status === "skipped" || log.status === "substituted")) return;
  await repo.setExerciseStatus(rx.id, statusFromSets(rx, sets) ?? "partial");
}

const isHttpUrl = (url: string) => /^https?:\/\/\S+$/i.test(url.trim());

export function AthleteSession() {
  const [programId, setProgramId] = useState<string | null>(null);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [rest, setRest] = useState<{ endsAt: number; total: number } | null>(null);
  // `?dzien=YYYY-MM-DD` (link from the calendar): open the session planned for that day. Read once; the screen renders after load.
  const [dayParam] = useState(() => (typeof window === "undefined" ? null : linkedDay(new URLSearchParams(window.location.search).get("dzien"))));
  const { data, today, error, reload, loadedAt } = useLocalData((now) => loadAll(programId ?? linkedPlan(), now), programId ?? "");
  const signedIn = useAccount().status === "signedIn";
  // Coach replies the athlete has already seen (this browser only); the rule is in @wydolni/core.
  const [seen, setSeen] = useState<SeenReplies>(() => (typeof window === "undefined" ? {} : readSeenReplies()));

  if (error) {
    return (
      <Card className="p-4 sm:p-5">
        <p className="text-md text-ink">{t("strength.athlete.loadError")}</p>
        <Button className="mt-3" onClick={reload}>{t("strength.athlete.retry")}</Button>
      </Card>
    );
  }
  if (data === null || today === null) return <p className="text-md text-muted">{t("strength.athlete.loading")}</p>;
  if (data.program === null) {
    return (
      <EmptyState
        icon="plan"
        variant="page"
        title={t("strength.athlete.emptyTitle")}
        text={t("strength.ready.emptyText")}
        action={
          <div className="flex flex-wrap justify-center gap-2">
            <ButtonLink href={READY_PLANS_HREF}>{t("strength.ready.pick")}</ButtonLink>
            <ButtonLink href={EDITOR_HREF} variant="secondary">{t("strength.athlete.emptyAction")}</ButtonLink>
          </div>
        }
      />
    );
  }

  const { program, sessions } = data.program;
  const chosen = sessions.find((s) => s.session.id === sessionId) ?? (dayParam ? sessions.find((s) => s.session.plannedOn === dayParam) : undefined) ?? pickSession(sessions, today);
  // A week with only accessory lines has no trainable session, but its checklist must still show.
  const accessoryOnly = chosen ? null : data.program.accessory.find((a) => a.items.length > 0) ?? null;
  const startRest = (seconds: number | null) => setRest(seconds === null || seconds <= 0 ? null : { endsAt: Date.now() + seconds * 1000, total: seconds });

  return (
    <div className={["flex flex-col gap-4", rest ? "pb-24" : ""].join(" ")}>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex min-w-0 flex-col gap-1 sm:flex-1">
          {data.programs.length > 1 ? (
            <Select
              className="sm:max-w-xs"
              label={t("strength.athlete.programs")}
              value={program.id}
              onChange={(e) => { setProgramId(e.target.value); setSessionId(null); }}
            >
              {data.programs.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
            </Select>
          ) : (
            <p className="text-lg font-semibold text-ink">{program.title}</p>
          )}
          {isCoachProgram(program) && program.authorId ? <FromCoachLine coachId={program.authorId} /> : null}
        </div>
        <div className="flex min-w-0 flex-wrap gap-2 sm:justify-end">
          {chosen ? <StrengthPrintButton label={t("strength.athlete.print")} /> : null}
          <ButtonLink href={EDITOR_HREF} variant="secondary">{t("strength.athlete.editPlan")}</ButtonLink>
          {chosen && chosen.items.length > 0 ? (
            <StrengthCopyText
              text={sessionAsText(
                t("strength.athlete.textHeading", { program: program.title, week: chosen.session.week, label: chosen.session.label }),
                chosen.items.map((i) => i.prescription),
              )}
            />
          ) : null}
        </div>
      </div>

      {sessions.length > 1 ? (
        <div role="group" aria-label={t("strength.athlete.sessions")} className="flex flex-wrap gap-2">
          {sessions.map(({ session, items }) => {
            const fresh = session.id === chosen?.session.id ? 0 : countUnseenReplies(items.map((i) => i.log), seen);
            return (
              <FilterChip key={session.id} pressed={session.id === chosen?.session.id} onClick={() => setSessionId(session.id)}>
                {t("strength.athlete.sessionLabel", { week: session.week, label: session.label })}
                {session.plannedOn === today ? ` · ${t("strength.athlete.today")}` : ""}
                {fresh > 0 ? ` · ${t("strength.athlete.newReplies", { count: fresh })}` : ""}
              </FilterChip>
            );
          })}
        </div>
      ) : null}

      {rest ? <RestTimer rest={rest} onAdd={() => setRest({ endsAt: rest.endsAt + REST_STEP_S * 1000, total: rest.total + REST_STEP_S })} onSkip={() => setRest(null)} /> : null}

      {chosen ? (
        <SessionView key={chosen.session.id} coached={isCoachProgram(program)} items={chosen.items} history={data.history} reload={reload} startRest={startRest} seen={seen} onSeen={setSeen} />
      ) : (
        accessoryOnly ? null : <EmptyState icon="plan" text={t("strength.athlete.emptySession")} />
      )}
      {accessoryOnly ? <AccessoryChecklist block={accessoryOnly} week={accessoryOnly.session.week} reload={reload} /> : null}
      {chosen ? <AccessoryChecklist block={data.program.accessory.find((a) => a.session.week === chosen.session.week) ?? null} week={chosen.session.week} reload={reload} /> : null}
      <StrengthTonnageStrip version={loadedAt} />
      {signedIn ? null : <p className="text-sm text-muted">{t("strength.athlete.localNote")}</p>}
      {chosen ? (
        <StrengthPrintWeek
          title={program.title}
          week={chosen.session.week}
          sessions={sessions.filter((s) => s.session.week === chosen.session.week)}
          accessory={data.program.accessory.find((a) => a.session.week === chosen.session.week) ?? null}
        />
      ) : null}
    </div>
  );
}

/** One row = one guard: a fast double tap writes once, and two rows ticked one after the other are both saved. */
function AccessoryRow({ item, reload }: { item: Item; reload: () => void }) {
  const { prescription: rx, log } = item;
  const saving = useSave();
  const ticked = log?.status === "done";
  const summary = formatPrescription({ repsText: rx.repsText, sets: rx.sets });
  async function toggle() {
    const repo = strengthRepo();
    const slots = setSlots(rx);
    const saved = await saving.run(async () => {
      if (ticked) {
        for (const slot of slots) await repo.unlogSet(rx.id, slot.setNo, slot.side);
        await repo.setExerciseStatus(rx.id, "partial");
      } else {
        for (const slot of slots) await repo.logSet(rx.id, { set_no: slot.setNo, side: slot.side, done: true });
        await repo.setExerciseStatus(rx.id, "done");
      }
    });
    if (saved) reload();
  }
  return (
    <>
      <label className="flex min-h-11 cursor-pointer items-center gap-3 py-1">
        <input
          type="checkbox"
          className="size-6 shrink-0"
          checked={ticked}
          aria-label={t("strength.athlete.accessoryTick", { name: rx.exercise })}
          onChange={() => void toggle()}
        />
        <span className={ticked ? "text-md text-muted line-through" : "text-md text-ink"}>
          {[rx.exercise, summary, rx.coachComment].filter((x) => x !== "").join(" · ")}
        </span>
      </label>
      <SaveError show={saving.error} />
    </>
  );
}

/** Accessory/mobility list of the week: one tap per row ticks every set as planned, a second tap undoes it. */
function AccessoryChecklist({ block, week, reload }: { block: LoadedProgram["accessory"][number] | null; week: number; reload: () => void }) {
  if (block === null || block.items.length === 0) return null;
  const done = block.items.filter((i) => i.log?.status === "done").length;
  return (
    <Card className="p-4 sm:p-5">
      <p className="text-md font-semibold text-ink">{t("strength.athlete.accessoryTitle", { week })}</p>
      <p className="text-sm text-muted">{t("strength.athlete.accessoryProgress", { done, total: block.items.length })}</p>
      <ul className="mt-2 flex flex-col gap-1">
        {block.items.map((item) => (
          <li key={item.prescription.id}>
            <AccessoryRow item={item} reload={reload} />
          </li>
        ))}
      </ul>
    </Card>
  );
}

function SessionView({
  coached,
  items,
  history,
  reload,
  startRest,
  seen,
  onSeen,
}: {
  coached: boolean;
  items: Item[];
  history: ExerciseHistoryEntry[];
  reload: () => void;
  startRest: (seconds: number | null) => void;
  seen: SeenReplies;
  onSeen: (seen: SeenReplies) => void;
}) {
  // Replies that were new when the session opened keep their marker while it is open; then they count as seen.
  const [freshIds] = useState(() => new Set(items.filter((i) => isReplyUnseen(i.log, seen)).map((i) => i.prescription.id)));
  useEffect(() => {
    const next = markRepliesSeen(items.map((i) => i.log), seen);
    if (next === seen) return;
    writeSeenReplies(next);
    onSeen(next);
  }, [items, seen, onSeen]);
  if (items.length === 0) return <EmptyState icon="plan" text={t("strength.athlete.emptySession")} />;
  const progress = sessionProgress(items);
  return (
    <div className="flex flex-col gap-4">
      {progress.total === 0 ? (
        <p className="text-md font-semibold text-ink">{t("strength.athlete.onlyOptional")}</p>
      ) : (
        <div className="flex flex-col gap-2">
          <p className="text-md font-semibold text-ink">{t("strength.athlete.progress", { done: progress.finished, total: progress.total })}</p>
          <ProgressBar fraction={progress.finished / progress.total} label={t("strength.athlete.progress", { done: progress.finished, total: progress.total })} />
        </div>
      )}
      {progress.complete ? <Notice tone="ok">{t("strength.athlete.complete")}</Notice> : null}
      <ol className="flex flex-col gap-3">
        {items.map((item) => (
          <li key={item.prescription.id}>
            <ExerciseCard coached={coached} item={item} history={history} reload={reload} startRest={startRest} replyIsNew={freshIds.has(item.prescription.id)} />
          </li>
        ))}
      </ol>
    </div>
  );
}

function plannedText(p: PlannedSet): string {
  const parts: string[] = [];
  if (p.reps !== null) parts.push(t("strength.athlete.plannedReps", { reps: p.reps }));
  if (p.distanceM !== null) parts.push(t("strength.athlete.plannedDistance", { m: p.distanceM }));
  if (p.loadKg !== null) parts.push(t("strength.athlete.plannedLoad", { kg: formatKg(p.loadKg) }));
  if (p.rir !== null) parts.push(t("strength.athlete.plannedRir", { rir: p.rir }));
  return parts.join(" · ");
}

function doneText(s: StrengthSetLog): string {
  const parts: string[] = [];
  if (s.repsDone !== null) parts.push(t("strength.athlete.plannedReps", { reps: s.repsDone }));
  if (s.distanceM !== null) parts.push(t("strength.athlete.plannedDistance", { m: s.distanceM }));
  if (s.loadKg !== null) parts.push(t("strength.athlete.plannedLoad", { kg: formatKg(s.loadKg) }));
  if (s.rir !== null) parts.push(t("strength.athlete.plannedRir", { rir: s.rir }));
  return parts.join(" · ");
}

function slotName(slot: SetSlot): string {
  if (slot.side === null) return t("strength.athlete.setLabel", { n: slot.setNo });
  return t("strength.athlete.setLabelSide", { n: slot.setNo, side: t(slot.side === "left" ? "strength.athlete.left" : "strength.athlete.right") });
}

function ExerciseCard({
  coached,
  item,
  history,
  reload,
  startRest,
  replyIsNew,
}: {
  /** Somebody else wrote the plan: the comment is theirs. */
  coached: boolean;
  item: Item;
  history: ExerciseHistoryEntry[];
  reload: () => void;
  startRest: (seconds: number | null) => void;
  replyIsNew: boolean;
}) {
  const { prescription: rx, log } = item;
  const [skipping, setSkipping] = useState(false);
  const [usedKg, setUsedKg] = useState<number | null>(null);
  const slots = setSlots(rx).map((slot) =>
    usedKg === null ? slot : { ...slot, planned: { ...slot.planned, loadKg: usedKg } },
  );
  const prev = lastTime(rx, history.filter((h) => h.log.prescriptionId !== rx.id));
  const summary = formatPrescription({ repsText: rx.repsText, sets: rx.sets, rir: rx.rir, tempo: rx.tempo, restText: rx.restText });
  const load = formatLoad(rx.loadText);
  const setAside = log !== null && (log.status === "skipped" || log.status === "substituted");

  const restoring = useSave();
  async function restore() {
    if (await restoring.run(() => strengthRepo().setExerciseStatus(rx.id, statusFromSets(rx, log?.sets ?? []) ?? "partial"))) reload();
  }

  return (
    <Card className="flex flex-col gap-3 p-4 sm:p-5">
      <div className="flex flex-col gap-1">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-lg font-semibold text-ink [overflow-wrap:anywhere]">{rx.exercise}</h2>
          {rx.optional ? <Badge size="xs">{t("strength.athlete.optional")}</Badge> : null}
        </div>
        {summary !== "" || load !== "" ? (
          <p className="text-md text-ink tabular-nums">{[summary, load].filter((x) => x !== "").join(" · ")}</p>
        ) : null}
        {prev && prev.loadKg !== null ? (
          <p className="text-sm text-muted tabular-nums">
            {t("strength.athlete.lastTime", {
              value: prev.reps !== null ? t("strength.athlete.lastTimeLoadReps", { kg: formatKg(prev.loadKg), reps: prev.reps }) : formatKg(prev.loadKg),
            })}
          </p>
        ) : null}
      </div>

      {rx.coachComment.trim() !== "" ? (
        <div className="rounded-control bg-zebra px-3 py-2">
          <p className="text-sm font-medium text-muted">{t(coached ? "strength.athlete.coachComment" : "strength.athlete.planNote")}</p>
          <p className="text-md text-ink whitespace-pre-line break-words"><LinkedText text={rx.coachComment} /></p>
        </div>
      ) : null}
      {isHttpUrl(rx.videoUrl) ? <ExternalLink href={rx.videoUrl.trim()}>{t("strength.athlete.video")}</ExternalLink> : null}
      <ExerciseHistory rx={rx} history={history} usedKg={usedKg} onUse={setUsedKg} />

      {setAside && log ? (
        <div className="flex flex-col gap-2">
          <p className="text-md text-ink">
            {log.status === "substituted" && log.substitute !== ""
              ? t("strength.athlete.substituted", { name: log.substitute })
              : t("strength.athlete.skipped")}
          </p>
          <div>
            <Button variant="secondary" onClick={() => void restore()}>{t("strength.athlete.restore")}</Button>
          </div>
          <SaveError show={restoring.error} />
        </div>
      ) : (
        <>
          <ul className="flex flex-col gap-2">
            {slots.map((slot) => (
              <li key={`${slot.setNo}-${slot.side ?? "both"}`}>
                <SlotRow rx={rx} slot={slot} logged={slotLog(log, slot)} reload={reload} startRest={startRest} />
              </li>
            ))}
          </ul>
          {slots.length === 0 ? <FreeSetRow rx={rx} log={log} reload={reload} /> : null}
          {skipping ? (
            <SkipForm rx={rx} onDone={() => { setSkipping(false); reload(); }} onCancel={() => setSkipping(false)} />
          ) : (
            <div>
              <TextButton tone="muted" onClick={() => setSkipping(true)}>{t("strength.athlete.skip")}</TextButton>
            </div>
          )}
        </>
      )}

      <NoteField key={`${rx.id}:${log?.athleteNote ?? ""}`} rx={rx} log={log} />
      {log && log.coachReply.trim() !== "" ? (
        <div className="rounded-control bg-zebra px-3 py-2">
          <p className="flex items-center gap-2 text-sm font-medium text-muted">
            {t("strength.athlete.coachReply")}
            {replyIsNew ? <Badge tone="accent" size="xs">{t("strength.athlete.newReply")}</Badge> : null}
          </p>
          <p className="text-md text-ink whitespace-pre-line break-words"><LinkedText text={log.coachReply} /></p>
        </div>
      ) : null}
    </Card>
  );
}

/** Set rows waiting to receive focus after a tick/undo/cancel (see `SlotRow`); one entry per set at most. */
const pendingFocus = new Map<string, "done" | "open">();

function SlotRow({
  rx,
  slot,
  logged,
  reload,
  startRest,
}: {
  rx: StrengthPrescription;
  slot: SetSlot;
  logged: StrengthSetLog | null;
  reload: () => void;
  startRest: (seconds: number | null) => void;
}) {
  const [editing, setEditing] = useState(false);
  const name = slotName(slot);
  const planned = plannedText(slot.planned);
  const done = logged?.done === true;
  // The button that was pressed disappears when the set flips between open and done, so focus would drop to the
  // page. Move it to this set's own control instead: "Zmień" once done, "Zgodnie z planem" once open again (#2005).
  const doneRef = useRef<HTMLButtonElement>(null);
  const openRef = useRef<HTMLButtonElement>(null);
  // Kept outside the component (keyed by set) so it survives a remount, e.g. when the exercise card switches layout.
  const focusKey = `${rx.id}:${slot.setNo}:${slot.side ?? ""}`;
  const setFocusAfter = (target: "done" | "open") => {
    pendingFocus.set(focusKey, target);
  };
  useEffect(() => {
    const target = pendingFocus.get(focusKey);
    if (target === "done" && done && !editing) {
      doneRef.current?.focus();
      pendingFocus.delete(focusKey);
    } else if (target === "open" && !done && !editing) {
      openRef.current?.focus();
      pendingFocus.delete(focusKey);
    }
  }, [focusKey, done, editing]);

  // One write at a time: a double tap logs one set, and a set that could not be saved says so instead of staying open silently.
  const saving = useSave();

  async function save(values: { reps: number | null; distance: number | null; load: number | null; rir: number | null }) {
    const ok = await saving.run(async () => {
      await strengthRepo().logSet(rx.id, {
        set_no: slot.setNo,
        side: slot.side,
        reps_done: values.reps,
        distance_m: values.distance,
        load_kg: values.load,
        rir: values.rir,
        done: true,
      });
      await syncStatus(rx);
    });
    if (!ok) return;
    setEditing(false);
    setFocusAfter("done");
    reload();
    startRest(restAfterSlot(rx, slot));
  }

  async function undo() {
    const ok = await saving.run(async () => {
      await strengthRepo().unlogSet(rx.id, slot.setNo, slot.side);
      await syncStatus(rx);
    });
    if (!ok) return;
    setFocusAfter("open");
    reload();
  }

  const asPlanned = () =>
    save({ reps: slot.planned.reps, distance: slot.planned.distanceM, load: slot.planned.loadKg, rir: slot.planned.rir });

  const doneLine = done && logged
    ? isAsPlanned(slot.planned, logged) ? t("strength.athlete.doneAsPlanned") : t("strength.athlete.doneValues", { values: doneText(logged) })
    : null;

  return (
    <div className={["flex flex-col gap-2 rounded-control border px-3", done ? "border-ok/30 bg-ok-soft py-1" : "border-line py-2"].join(" ")}>
      {done ? (
        // A finished set collapses to one line: name, what was done, small actions.
        <div className="flex items-center justify-between gap-2">
          <p className="min-w-0 text-sm text-ink tabular-nums">
            <span className="font-semibold">{name}</span>
            <span className="text-muted"> · </span>
            {doneLine}
          </p>
          {!editing ? (
            <div className="flex shrink-0 items-center">
              <Button ref={doneRef} variant="ghost" size="sm" aria-label={t("strength.athlete.changeFor", { set: name })} onClick={() => setEditing(true)}>
                {t("strength.athlete.change")}
              </Button>
              <Button variant="ghost" size="sm" aria-label={t("strength.athlete.undoFor", { set: name })} onClick={() => void undo()}>
                {t("strength.athlete.undo")}
              </Button>
            </div>
          ) : null}
        </div>
      ) : (
        <>
          <p className="text-md text-ink tabular-nums">
            <span className="font-semibold">{name}</span>
            {planned !== "" ? <span className="text-muted"> · {planned}</span> : null}
          </p>
          {!editing ? (
            <div className="flex items-center gap-2">
              <Button ref={openRef} className="min-w-0 flex-1" aria-label={t("strength.athlete.asPlannedFor", { set: name })} onClick={() => void asPlanned()}>
                <span aria-hidden="true">✓</span> {t("strength.athlete.asPlanned")}
              </Button>
              <Button variant="secondary" aria-label={t("strength.athlete.changeFor", { set: name })} onClick={() => setEditing(true)}>
                {t("strength.athlete.change")}
              </Button>
            </div>
          ) : null}
        </>
      )}
      {editing ? (
        <SetEditor
          planned={slot.planned}
          initial={done ? logged : null}
          onSave={(v) => void save(v)}
          onCancel={() => {
            setEditing(false);
            setFocusAfter(done ? "done" : "open");
          }}
        />
      ) : null}
      <SaveError show={saving.error} />
    </div>
  );
}

/** An exercise without a readable set count: one row to tick a set at a time. */
function FreeSetRow({ rx, log, reload }: { rx: StrengthPrescription; log: StrengthExerciseLog | null; reload: () => void }) {
  const ticked = (log?.sets ?? []).filter((s) => s.done).length;
  const slot: SetSlot = { setNo: ticked + 1, side: null, planned: { side: null, reps: null, distanceM: null, loadKg: null, rir: null } };
  return <SlotRow rx={rx} slot={slot} logged={null} reload={reload} startRest={() => undefined} />;
}

const numText = (n: number | null | undefined) => (n === null || n === undefined ? "" : String(n).replace(".", ","));

function SetEditor({
  planned,
  initial,
  onSave,
  onCancel,
}: {
  planned: PlannedSet;
  initial: StrengthSetLog | null;
  onSave: (v: { reps: number | null; distance: number | null; load: number | null; rir: number | null }) => void;
  onCancel: () => void;
}) {
  const distanceMode = planned.distanceM !== null;
  const [reps, setReps] = useState(numText(initial ? (distanceMode ? initial.distanceM : initial.repsDone) : distanceMode ? planned.distanceM : planned.reps));
  const [load, setLoad] = useState(numText(initial ? initial.loadKg : planned.loadKg));
  const [rir, setRir] = useState(numText(initial ? initial.rir : planned.rir));
  const [tried, setTried] = useState(false);

  const read = (text: string, max: number) => (text.trim() === "" ? { ok: true, value: null } : ((v) => ({ ok: v !== null, value: v }))(parseDecimalInRange(text, 0, max)));
  const repsMax = distanceMode ? MAX.distance : MAX.reps;
  const whole = (x: { ok: boolean; value: number | null }) => ({ ...x, ok: x.ok && (x.value === null || Number.isInteger(x.value)) });
  const r = distanceMode ? read(reps, repsMax) : whole(read(reps, repsMax));
  const l = read(load, MAX.load);
  const q = whole(read(rir, MAX.rir));

  return (
    <form
      className="flex flex-col gap-3"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        setTried(true);
        if (!r.ok || !l.ok || !q.ok) return;
        onSave({ reps: distanceMode ? null : r.value, distance: distanceMode ? r.value : null, load: l.value, rir: q.value });
      }}
    >
      <div className="grid grid-cols-3 gap-2">
        <Field
          numeric
          inputMode="numeric"
          label={t(distanceMode ? "strength.athlete.fieldDistance" : "strength.athlete.fieldReps")}
          value={reps}
          onChange={(e) => setReps(e.target.value)}
          error={tried && !r.ok ? t(distanceMode ? "strength.athlete.invalid" : "strength.athlete.invalidWhole", { max: repsMax }) : undefined}
        />
        <Field
          numeric
          inputMode="decimal"
          label={t("strength.athlete.fieldLoad")}
          value={load}
          onChange={(e) => setLoad(e.target.value)}
          error={tried && !l.ok ? t("strength.athlete.invalid", { max: MAX.load }) : undefined}
        />
        <Field
          numeric
          inputMode="numeric"
          label={t("strength.athlete.fieldRir")}
          value={rir}
          onChange={(e) => setRir(e.target.value)}
          error={tried && !q.ok ? t("strength.athlete.invalidWhole", { max: MAX.rir }) : undefined}
        />
      </div>
      <div className="flex flex-wrap gap-2">
        <Button type="submit">{t("strength.athlete.save")}</Button>
        <Button type="button" variant="ghost" onClick={onCancel}>{t("strength.athlete.cancel")}</Button>
      </div>
    </form>
  );
}

type Reason = "reasonTime" | "reasonEquipment" | "reasonPain" | "reasonOther";
const REASONS: Reason[] = ["reasonTime", "reasonEquipment", "reasonPain", "reasonOther"];

function SkipForm({ rx, onDone, onCancel }: { rx: StrengthPrescription; onDone: () => void; onCancel: () => void }) {
  const [reason, setReason] = useState<Reason | null>(null);
  const [substitute, setSubstitute] = useState("");

  const saving = useSave();

  async function write() {
    const repo = strengthRepo();
    const name = substitute.trim();
    if (name !== "") {
      await repo.setExerciseStatus(rx.id, "substituted", name);
    } else {
      await repo.setExerciseStatus(rx.id, "skipped");
    }
    if (reason !== null) {
      const current = (await currentLog(rx.id))?.athleteNote ?? "";
      const line = t("strength.athlete.skippedReason", { reason: t(`strength.athlete.${reason}`) });
      if (!current.includes(line)) await repo.setAthleteNote(rx.id, current.trim() === "" ? line : `${line}\n${current}`);
    }
  }

  async function submit() {
    if (await saving.run(write)) onDone();
  }

  return (
    <form className="flex flex-col gap-3 rounded-control border border-line px-3 py-3" onSubmit={(e) => { e.preventDefault(); void submit(); }}>
      <p className="text-md font-semibold text-ink">{t("strength.athlete.skipTitle")}</p>
      <div role="group" aria-label={t("strength.athlete.skipReasons")} className="flex flex-wrap gap-2">
        {REASONS.map((key) => (
          <FilterChip key={key} pressed={reason === key} onClick={() => setReason(reason === key ? null : key)}>
            {t(`strength.athlete.${key}`)}
          </FilterChip>
        ))}
      </div>
      <Field label={t("strength.athlete.substitute")} placeholder={t("strength.athlete.substitutePlaceholder")} value={substitute} onChange={(e) => setSubstitute(e.target.value)} />
      <SaveError show={saving.error} />
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={saving.busy}>{t("strength.athlete.skipConfirm")}</Button>
        <Button type="button" variant="ghost" onClick={onCancel}>{t("strength.athlete.cancel")}</Button>
      </div>
    </form>
  );
}

function NoteField({ rx, log }: { rx: StrengthPrescription; log: StrengthExerciseLog | null }) {
  const [value, setValue] = useState(log?.athleteNote ?? "");
  const [saved, setSaved] = useState(false);
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState(() => (log?.athleteNote ?? "") !== "");
  const [id] = useState(() => `note-${rx.id}`);

  async function save() {
    if (value === (log?.athleteNote ?? "")) return;
    const ok = await attemptSave(() => strengthRepo().setAthleteNote(rx.id, value));
    setSaved(ok);
    setFailed(!ok);
  }

  if (!open) {
    return (
      <div>
        <TextButton tone="muted" aria-expanded={false} onClick={() => setOpen(true)}>{t("strength.athlete.addNote")}</TextButton>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-medium text-ink">{t("strength.athlete.note")}</label>
      <textarea
        id={id}
        rows={2}
        className={controlClass({ className: "w-full py-2" })}
        placeholder={t("strength.athlete.notePlaceholder")}
        value={value}
        onChange={(e) => { setValue(e.target.value); setSaved(false); }}
        onBlur={() => void save()}
        autoFocus={(log?.athleteNote ?? "") === ""}
      />
      <p className="min-h-5 text-sm text-muted" aria-live="polite">{saved ? t("strength.athlete.noteSaved") : ""}</p>
      <SaveError show={failed} />
    </div>
  );
}

function RestTimer({ rest, onAdd, onSkip }: { rest: { endsAt: number; total: number }; onAdd: () => void; onSkip: () => void }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  const left = Math.max(0, Math.ceil((rest.endsAt - now) / 1000));
  const finished = left === 0;
  return (
    <div className={`${CARD_SURFACE} fixed inset-x-3 ${ABOVE_BOTTOM_NAV} z-20 flex flex-col gap-2 px-4 py-3 shadow-sm wide:bottom-6 wide:left-auto wide:right-6 wide:w-[26rem]`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-lg font-semibold text-ink tabular-nums" aria-live={finished ? "polite" : "off"}>
          {finished ? t("strength.athlete.restDone") : t("strength.athlete.restLeft", { time: formatDuration(left) })}
        </p>
        <div className="flex gap-2">
          {!finished ? <Button variant="secondary" onClick={onAdd}>{t("strength.athlete.restAdd")}</Button> : null}
          <Button variant="ghost" onClick={onSkip}>{t(finished ? "strength.athlete.cancel" : "strength.athlete.restSkip")}</Button>
        </div>
      </div>
      <ProgressBar fraction={rest.total === 0 ? 1 : 1 - left / rest.total} label={t("strength.athlete.rest")} />
    </div>
  );
}
