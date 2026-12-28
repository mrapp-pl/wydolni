"use client";

import { useState, type ReactNode } from "react";
import { addDays } from "@wydolni/core/calendar";
import type { AdaptDay } from "@wydolni/core/plan-adapt";
import { proposeStrengthMove, STRENGTH_MOVE_WINDOW_DAYS, type StrengthMoveProposal, type StrengthSessionWithItems } from "@wydolni/core/strength-adapt";
import type { ReadinessVerdict } from "@wydolni/core/readiness";
import { plannedSets } from "@wydolni/core/strength";
import { isHeavyPlannedSession, strengthReadinessHint } from "@wydolni/core/strength-key-run";
import { pickSession, sessionProgress } from "@wydolni/core/strength-session";
import { t } from "@wydolni/ui-tokens/i18n";
import { toAdaptDay } from "@/components/plan/adapt";
import { repos, useLocalData } from "@/components/plan/data";
import { dayLabel } from "@/components/plan/format";
import { SectionTitle } from "@/components/plan/ui";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { dismissKey, dismissMissed, readMissedDismissed } from "@/lib/strength-missed-dismissed";
import { useStrengthOn } from "@/lib/coaching";
import { openingProgramId, programForAthlete } from "@wydolni/data/strength";
import { strengthRepo } from "./data";

/** Running days from today through the move window (+1 for "the day before a key run"); none when there is no plan. */
async function runWindow(today: string): Promise<AdaptDay[]> {
  try {
    return (await repos().plan.listRange(today, addDays(today, STRENGTH_MOVE_WINDOW_DAYS))).map(toAdaptDay);
  } catch {
    return [];
  }
}

async function load(today: string) {
  const repo = strengthRepo();
  const programs = await repo.listPrograms();
  const openId = await openingProgramId(repo, programs, today);
  const program = programs.find((p) => p.id === openId);
  if (!program) return { title: "", session: null, progress: null, today, empty: true, sessions: [], runPlan: [], heavyToday: false };
  const [full, runPlan] = await Promise.all([repo.load(program.id), runWindow(today)]);
  const loaded = full && programForAthlete(full);
  const sessions: StrengthSessionWithItems[] = loaded?.sessions ?? [];
  const chosen = loaded ? pickSession(loaded.sessions, today) : null;
  // Ciężka sesja zaplanowana na dziś (do podpowiedzi przy gorszej gotowości, #2115).
  const heavyToday = !!chosen && chosen.session.plannedOn === today && isHeavyPlannedSession(chosen.items, (i) => plannedSets(i.prescription));
  const base = { title: program.title, today, empty: false, sessions, runPlan, heavyToday };
  return chosen ? { ...base, session: chosen.session, progress: sessionProgress(chosen.items) } : { ...base, session: null, progress: null };
}

/** The strength session of the day for Today; `data` is null while loading or when strength is not part of this user's app. */
export function useStrengthToday() {
  const on = useStrengthOn();
  const { data, error, reload } = useLocalData(load, on ? "on" : "off");
  const state: "planned" | "done" | "none" =
    !on || !data?.session || data.session.plannedOn !== data.today ? "none" : data.progress?.complete ? "done" : "planned";
  return { on, data: on ? data : null, pending: on && data === null && !error, failed: on && data === null && error, state, reload };
}

export type StrengthToday = ReturnType<typeof useStrengthToday>;

type CardProps = {
  /** Dzisiejszy werdykt gotowości (tylko ze zgodą na dane o zdrowiu) — przy ciężkiej sesji dziś dodaje podpowiedź. */
  readiness?: ReadinessVerdict | null;
  /** The screen's action row; it replaces the card's own "open" button when it already offers it. */
  actions?: ReactNode;
  ownButton?: boolean;
};

/** Pulpit: najbliższy trening siłowy (tylko z włączonym modułem siłowym). Bez planu — skrót do edytora. */
export function StrengthTodayCard(props: CardProps) {
  return <StrengthTodayView strength={useStrengthToday()} {...props} />;
}

/** The same card for a screen that already reads `useStrengthToday` (Today places it by the session's state). */
export function StrengthTodayView({ strength, readiness = null, actions, ownButton = true }: CardProps & { strength: StrengthToday }) {
  const { data, reload } = strength;
  if (data === null) return null;
  if (data.empty) {
    return (
      <Card className="flex flex-col gap-3">
        <SectionTitle>{t("strength.today.title")}</SectionTitle>
        <p className="max-w-prose text-md text-muted">{t("strength.athlete.emptyText")}</p>
        <div>
          <ButtonLink href="/app/trener/silowy" variant="secondary">{t("strength.athlete.emptyAction")}</ButtonLink>
        </div>
        {actions}
      </Card>
    );
  }
  const { session, progress } = data;
  const label = session ? t("strength.athlete.sessionLabel", { week: session.week, label: session.label }) : data.title;
  const progressText = progress ? t("strength.athlete.progress", { done: progress.finished, total: progress.total }) : "";
  // A "rest" verdict and "move it to today" would contradict each other; the proposal waits for another day.
  const proposal = proposeStrengthMove(data.sessions, data.runPlan, data.today);
  const missed = (
    <MissedStrengthCard
      sessions={data.sessions}
      proposal={readiness === "rest" && proposal?.toDate === data.today ? null : proposal}
      today={data.today}
      onChanged={reload}
    />
  );
  return (
    <>
      {actions ? null : missed}
      <Card className="flex flex-col gap-3">
        <SectionTitle>{session?.plannedOn === data.today ? t("strength.today.titleToday") : t("strength.today.title")}</SectionTitle>
        <p className="text-md font-semibold text-ink">{label}</p>
        {strengthReadinessHint(readiness, data.heavyToday) ? (
          <p className="text-sm text-muted" data-testid="strength-readiness-hint">{t("strength.today.readinessHint")}</p>
        ) : null}
        {progress && progress.total > 0 ? (
          <div className="flex flex-col gap-2">
            <p className="text-sm text-muted">{progress.complete ? t("strength.athlete.complete") : progressText}</p>
            <ProgressBar fraction={progress.finished / progress.total} label={progressText} />
          </div>
        ) : null}
        {ownButton ? (
          <div>
            <ButtonLink href="/app/silownia" variant="secondary">{t("strength.today.open")}</ButtonLink>
          </div>
        ) : null}
        {actions}
      </Card>
      {actions ? missed : null}
    </>
  );
}

const dayWord = (date: string, today: string) =>
  date === today ? t("strength.missed.today") : date === addDays(today, 1) ? t("strength.missed.tomorrow") : dayLabel(date);

type Outcome = { kind: "moved"; move: StrengthMoveProposal; session: string } | { kind: "undone"; from: string } | { kind: "error" };

/**
 * "Plan follows reality" for strength (#2112): a dated session that passed with nothing recorded gets one proposed
 * day (rule in @wydolni/core). One tap moves it (its `planned_on`), "Cofnij" puts it back, "Nie teraz" hides it here.
 */
export function MissedStrengthCard({
  sessions, proposal, today, onChanged,
}: {
  sessions: readonly StrengthSessionWithItems[];
  proposal: StrengthMoveProposal | null;
  today: string;
  onChanged: () => void;
}) {
  const [dismissed, setDismissed] = useState<readonly string[]>(() => (typeof window === "undefined" ? [] : readMissedDismissed()));
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [busy, setBusy] = useState(false);

  const sessionName = (id: string) => {
    const s = sessions.find((x) => x.session.id === id)?.session;
    return s ? t("strength.athlete.sessionLabel", { week: s.week, label: s.label }) : "";
  };

  async function setDay(id: string, day: string): Promise<boolean> {
    setBusy(true);
    try {
      await strengthRepo().updateSession(id, { planned_on: day });
      return true;
    } catch {
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function move(p: StrengthMoveProposal) {
    const ok = await setDay(p.sessionId, p.toDate);
    setOutcome(ok ? { kind: "moved", move: p, session: sessionName(p.sessionId) } : { kind: "error" });
    if (ok) onChanged();
  }

  async function undo(p: StrengthMoveProposal) {
    const ok = await setDay(p.sessionId, p.fromDate);
    setOutcome(ok ? { kind: "undone", from: p.fromDate } : { kind: "error" });
    if (ok) onChanged();
  }

  if (outcome?.kind === "moved") {
    return (
      <Card className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-md text-ok" role="status">{t("strength.missed.moved", { session: outcome.session, to: dayWord(outcome.move.toDate, today) })}</p>
        <Button variant="secondary" size="sm" disabled={busy} onClick={() => void undo(outcome.move)}>{t("strength.missed.undo")}</Button>
      </Card>
    );
  }

  const visible = proposal !== null && !dismissed.includes(dismissKey(proposal.sessionId, proposal.fromDate));
  if (!visible) {
    return outcome?.kind === "undone" ? <p className="text-md text-muted" role="status">{t("strength.missed.undone", { from: dayLabel(outcome.from) })}</p> : null;
  }
  const to = dayWord(proposal.toDate, today);
  return (
    <Card className="flex flex-col gap-3">
      <SectionTitle>{t("strength.missed.title")}</SectionTitle>
      <p className="max-w-prose text-md text-ink">{t("strength.missed.lead", { session: sessionName(proposal.sessionId), from: dayLabel(proposal.fromDate), to })}</p>
      <p className="max-w-prose text-sm text-muted">{t("strength.missed.why")}</p>
      {outcome?.kind === "error" ? <p className="text-md text-bad" role="alert">{t("strength.missed.error")}</p> : null}
      <div className="flex flex-wrap gap-3">
        <Button variant="secondary" disabled={busy} onClick={() => void move(proposal)}>{t("strength.missed.move", { to })}</Button>
        <Button
          variant="secondary"
          disabled={busy}
          onClick={() => {
            const key = dismissKey(proposal.sessionId, proposal.fromDate);
            dismissMissed(key);
            setDismissed((d) => [...d, key]);
            setOutcome(null);
          }}
        >
          {t("strength.missed.dismiss")}
        </Button>
      </div>
    </Card>
  );
}
