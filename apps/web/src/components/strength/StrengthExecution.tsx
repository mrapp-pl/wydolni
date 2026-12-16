"use client";

import { useId, useState } from "react";
import { formatKg, formatLoad, formatPrescription, weekExecutionSummary, executionRows, tonnageByWeek, weekStripMode, type ExecutionRow, type ExecutionTone, type StrengthProgram, type StrengthSetLog } from "@wydolni/core";
import type { LoadedProgram } from "@wydolni/data/strength";
import { t } from "@wydolni/ui-tokens/i18n";
import { useLocalData } from "@/components/plan/data";
import { Badge, type BadgeTone } from "@/components/ui/Badge";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { controlClass } from "@/components/ui/control";
import { EmptyState } from "@/components/ui/EmptyState";
import { ExternalLink } from "@/components/ui/ExternalLink";
import { FilterChip } from "@/components/ui/FilterChip";
import { SectionTitle } from "@/components/ui/SectionTitle";
import { strengthRepo } from "./data";

const EDITOR_HREF = "/app/trener/silowy";

const TONE_BADGE: Record<ExecutionTone, BadgeTone> = { pending: "muted", ok: "ok", changed: "warn", skipped: "neutral" };
const TONE_BORDER: Record<ExecutionTone, string> = {
  pending: "border-line",
  ok: "border-ok",
  changed: "border-warn",
  skipped: "border-line",
};

interface Loaded {
  programs: StrengthProgram[];
  program: LoadedProgram | null;
}

async function loadAll(programId: string | null): Promise<Loaded> {
  const repo = strengthRepo();
  const programs = await repo.listPrograms();
  const id = programs.find((p) => p.id === programId)?.id ?? programs[0]?.id ?? null;
  return { programs, program: id ? await repo.load(id) : null };
}

const isHttpUrl = (url: string) => /^https?:\/\/\S+$/i.test(url.trim());

function statusLabel(row: ExecutionRow): string {
  switch (row.comparison.status) {
    case "as_planned": return t("strength.execution.statusOk");
    case "changed": return t("strength.execution.statusChanged");
    case "skipped": return t("strength.execution.statusSkipped");
    case "substituted": {
      const name = row.log?.substitute.trim() ?? "";
      return name === "" ? t("strength.execution.statusSubstitutedNoName") : t("strength.execution.statusSubstituted", { name });
    }
    default: return t("strength.execution.statusPending");
  }
}

const DIFF_KEY = { sets: "strength.execution.diffSets", reps: "strength.execution.diffReps", load: "strength.execution.diffLoad", rir: "strength.execution.diffRir" } as const;

function setLine(set: StrengthSetLog): string {
  const side = set.side === "left" ? t("strength.execution.sideLeft") : set.side === "right" ? t("strength.execution.sideRight") : "";
  if (set.distanceM === null && set.repsDone === null && set.loadKg === null && set.rir === null) {
    return t("strength.execution.setAsPlanned", { n: set.setNo, side });
  }
  const reps = set.distanceM !== null ? `${set.distanceM} m` : set.repsDone !== null ? String(set.repsDone) : t("strength.execution.asPlanned");
  const load = set.loadKg !== null ? formatKg(set.loadKg) : t("strength.execution.asPlanned");
  const rir = set.rir !== null ? t("strength.execution.rirValue", { n: set.rir }) : "";
  return t("strength.execution.setLine", { n: set.setNo, side, reps, load, rir });
}

export function StrengthExecution() {
  const [programId, setProgramId] = useState<string | null>(null);
  const [week, setWeek] = useState<number | null>(null);
  const { data, error, reload } = useLocalData(() => loadAll(programId), programId ?? "");

  if (error) {
    return (
      <Card>
        <p className="text-md text-ink">{t("strength.execution.loadError")}</p>
        <Button className="mt-3" onClick={reload}>{t("strength.execution.retry")}</Button>
      </Card>
    );
  }
  if (data === null) return <p className="text-md text-muted">{t("strength.execution.loading")}</p>;
  if (data.program === null) {
    return (
      <EmptyState
        icon="plan"
        variant="page"
        title={t("strength.execution.emptyTitle")}
        text={t("strength.execution.emptyText")}
        action={<ButtonLink href={EDITOR_HREF}>{t("strength.execution.emptyAction")}</ButtonLink>}
      />
    );
  }
  return <WeekView key={data.program.program.id} loaded={data.program} programs={data.programs} week={week} setWeek={setWeek} pick={(id) => { setProgramId(id); setWeek(null); }} reload={reload} />;
}

function WeekView({
  loaded, programs, week, setWeek, pick, reload,
}: {
  loaded: LoadedProgram;
  programs: StrengthProgram[];
  week: number | null;
  setWeek: (n: number) => void;
  pick: (id: string) => void;
  reload: () => void;
}) {
  const weeks = [...new Set(loaded.sessions.map((s) => s.session.week))].sort((a, b) => a - b);
  // Default: the latest week with any record, otherwise the first week.
  const withLogs = weeks.filter((w) => loaded.sessions.some((s) => s.session.week === w && s.items.some((i) => i.log !== null)));
  const current = week !== null && weeks.includes(week) ? week : (withLogs[withLogs.length - 1] ?? weeks[0] ?? 1);
  const sessions = loaded.sessions.filter((s) => s.session.week === current);
  const summary = weekExecutionSummary(sessions);
  // All program weeks side by side (#2225): the same numbers as each week's summary.
  const tonnage = tonnageByWeek(loaded.sessions);
  // kg when any week has a planned load, otherwise sets (bodyweight / band programs, #2232).
  const strip = weekStripMode(tonnage);
  const stripPlanned = (w: (typeof tonnage)[number]) => (strip === "sets" ? w.plannedSets : w.plannedKg);
  const stripDone = (w: (typeof tonnage)[number]) => (strip === "sets" ? w.doneSets : w.doneKg);
  const stripMax = Math.max(0, ...tonnage.flatMap((w) => [stripPlanned(w), stripDone(w)]));
  const anyLog = sessions.some((s) => s.items.some((i) => i.log !== null));

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        {programs.length > 1 ? (
          <div role="group" aria-label={t("strength.coach.programs")} className="flex flex-wrap gap-2">
            {programs.map((p) => (
              <FilterChip key={p.id} pressed={p.id === loaded.program.id} onClick={() => pick(p.id)}>{p.title}</FilterChip>
            ))}
          </div>
        ) : (
          <p className="text-lg font-semibold text-ink">{loaded.program.title}</p>
        )}
        <ButtonLink href={EDITOR_HREF} variant="secondary">{t("strength.execution.editor")}</ButtonLink>
      </div>

      <div role="group" aria-label={t("strength.execution.weeks")} className="flex flex-wrap gap-2">
        {weeks.map((n) => (
          <FilterChip key={n} pressed={n === current} onClick={() => setWeek(n)}>{t("strength.execution.week", { n })}</FilterChip>
        ))}
      </div>

      <Card>
        <SectionTitle>{t("strength.execution.summaryTitle", { n: current })}</SectionTitle>
        <ul className="mt-3 grid gap-1 text-md text-ink sm:grid-cols-2">
          <li>{t("strength.execution.sessionsDone", { done: summary.sessionsDone, total: summary.sessions })}</li>
          <li>{t("strength.execution.setsDone", { done: summary.done.sets, planned: summary.planned.sets })}</li>
          {summary.planned.tonnageKg > 0 ? (
            <li>{t("strength.execution.tonnage", { done: Math.round(summary.done.tonnageKg), planned: Math.round(summary.planned.tonnageKg) })}</li>
          ) : null}
          <li className={summary.awaitingReply > 0 ? "font-semibold" : undefined}>{t("strength.execution.awaiting", { count: summary.awaitingReply })}</li>
          {summary.changed > 0 ? <li>{t("strength.execution.changedCount", { count: summary.changed })}</li> : null}
          {summary.skipped > 0 ? <li>{t("strength.execution.skippedCount", { count: summary.skipped })}</li> : null}
        </ul>
        {!anyLog ? <p className="mt-3 text-sm text-muted">{t("strength.execution.nothingLogged")}</p> : null}
      </Card>

      {strip !== null && stripMax > 0 ? (
        <Card data-testid="week-strip">
          <SectionTitle>{t(strip === "sets" ? "strength.execution.setsWeeksTitle" : "strength.execution.tonnageWeeksTitle")}</SectionTitle>
          <ul className="mt-3 flex flex-col gap-2">
            {tonnage.map((w) => (
              <li key={w.week} className="flex flex-col gap-1">
                <span className={`font-numeric text-md text-ink ${w.week === current ? "font-semibold" : ""}`}>
                  {t(strip === "sets" ? "strength.execution.setsWeekRow" : "strength.execution.tonnageWeekRow", {
                    n: w.week,
                    done: Math.round(stripDone(w)),
                    planned: Math.round(stripPlanned(w)),
                  })}
                </span>
                <span aria-hidden="true" className="relative block h-2 rounded-pill bg-lane">
                  <span className="absolute inset-y-0 left-0 rounded-pill bg-accent" style={{ width: `${Math.min(100, (stripDone(w) / stripMax) * 100)}%` }} />
                </span>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}

      {sessions.map(({ session, items }) => (
        <Card key={session.id}>
          <SectionTitle size="lg">{t("strength.execution.sessionLabel", { label: session.label })}</SectionTitle>
          <ul className="mt-3 flex flex-col gap-3">
            {executionRows(items).map((row) => (
              <ExerciseRow key={row.prescription.id} row={row} onSaved={reload} />
            ))}
          </ul>
        </Card>
      ))}
    </div>
  );
}

function ExerciseRow({ row, onSaved }: { row: ExecutionRow; onSaved: () => void }) {
  const { prescription: rx, log, comparison } = row;
  const id = useId();
  const [reply, setReply] = useState(log?.coachReply ?? "");
  const [saved, setSaved] = useState(false);
  const planLine = formatPrescription({ repsText: rx.repsText, sets: rx.sets, rir: rx.rir, tempo: rx.tempo, restText: rx.restText });
  const loadLine = rx.loadText.trim() === "" ? "" : ` · ${formatLoad(rx.loadText)}`;
  const doneSets = (log?.sets ?? []).filter((s) => s.done).sort((a, b) => a.setNo - b.setNo);
  const diffs = comparison.differences.map((d) => t(DIFF_KEY[d])).join(t("strength.execution.differencesSep"));
  const hasNote = (log?.athleteNote.trim() ?? "") !== "";

  async function save() {
    await strengthRepo().setCoachReply(rx.id, reply.trim());
    setSaved(true);
    onSaved();
  }

  return (
    <li className={`flex flex-col gap-2 rounded-control border-l-4 bg-lane/40 px-3 py-2 ${TONE_BORDER[row.tone]}`}>
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="text-md font-semibold text-ink">{rx.exercise || "—"}</h3>
        <Badge tone={TONE_BADGE[row.tone]}>{statusLabel(row)}</Badge>
        {rx.optional ? <Badge tone="outline" size="xs">{t("strength.execution.optional")}</Badge> : null}
        {row.needsReply ? <Badge tone="accent">{t("strength.execution.needsReply")}</Badge> : null}
      </div>
      <p className="text-sm text-muted"><span className="font-medium text-ink">{t("strength.execution.plan")}:</span> {planLine}{loadLine}</p>
      {rx.coachComment.trim() !== "" ? <p className="text-sm text-muted">{t("strength.execution.coachComment")}: {rx.coachComment}</p> : null}
      {rx.videoUrl.trim() !== "" && isHttpUrl(rx.videoUrl) ? <ExternalLink href={rx.videoUrl.trim()}>{t("strength.coach.watchVideo")}</ExternalLink> : null}
      {log !== null && row.tone !== "skipped" ? (
        <div className="text-sm text-ink">
          <p><span className="font-medium">{t("strength.execution.done")}:</span> {t("strength.execution.setsOf", { done: comparison.doneSets, planned: comparison.plannedSets })}</p>
          {diffs !== "" ? <p className="text-warn">{t("strength.execution.differences", { list: diffs })}</p> : null}
          {doneSets.length > 0 ? (
            <ul className="mt-1 text-muted">
              {doneSets.map((s) => <li key={`${s.setNo}-${s.side ?? ""}`}>{setLine(s)}</li>)}
            </ul>
          ) : null}
        </div>
      ) : null}
      {hasNote ? (
        <div className="rounded-control border border-line bg-surface px-3 py-2">
          <p className="text-sm font-medium text-ink">{t("strength.execution.athleteNote")}</p>
          <p className="whitespace-pre-wrap text-md text-ink">{log?.athleteNote}</p>
        </div>
      ) : null}
      {log !== null ? (
        <div className="flex flex-col gap-1">
          <label htmlFor={id} className="text-sm font-medium text-ink">{t("strength.execution.replyLabel")}</label>
          <textarea
            id={id}
            rows={2}
            className={controlClass({ className: "w-full py-2" })}
            placeholder={t("strength.execution.replyPlaceholder")}
            value={reply}
            onChange={(e) => { setReply(e.target.value); setSaved(false); }}
          />
          <div className="flex flex-wrap items-center gap-3">
            <Button size="sm" variant="secondary" disabled={reply.trim() === (log.coachReply ?? "").trim()} onClick={() => void save()}>{t("strength.execution.replySave")}</Button>
            <p className="min-h-5 text-sm text-muted" aria-live="polite">{saved ? t("strength.execution.replySaved") : ""}</p>
          </div>
        </div>
      ) : null}
    </li>
  );
}
