import { useState } from "react";
import { router } from "expo-router";
import { View } from "react-native";
import { formatKg, formatLoad, formatPrescription, executionRows, weekExecutionSummary, tonnageByWeek, weekStripUnit, lighterWeeks, type ExecutionRow, type ExecutionTone, type StrengthProgram, type StrengthSetLog } from "@wydolni/core";
import type { LoadedProgram } from "@wydolni/data/strength";
import { radius, space } from "@wydolni/ui-tokens";
import { t } from "@wydolni/ui-tokens/i18n";
import { Chips } from "@/components/nutrition/parts";
import { useLocalData } from "@/components/plan/data";
import { AppText } from "@/components/ui/AppText";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { LoadErrorState } from "@/components/ui/LoadErrorState";
import { LoadingState } from "@/components/ui/LoadingState";
import { Screen } from "@/components/ui/Screen";
import { TextLink } from "@/components/ui/TextLink";
import { useAppTheme } from "@/theme";
import { strengthRepo } from "./data";
import { StrengthVolumeCard } from "./StrengthVolumeCard";

type BadgeTone = "neutral" | "ok" | "warn" | "accent";
const TONE_BADGE: Record<ExecutionTone, BadgeTone> = { pending: "neutral", ok: "ok", changed: "warn", skipped: "neutral" };
const DIFF_KEY = { sets: "strength.execution.diffSets", reps: "strength.execution.diffReps", load: "strength.execution.diffLoad", rir: "strength.execution.diffRir" } as const;

interface Loaded {
  programs: StrengthProgram[];
  program: LoadedProgram | null;
}

async function loadAll(programId: string | null): Promise<Loaded> {
  const programs = await strengthRepo.listPrograms();
  const id = programs.find((p) => p.id === programId)?.id ?? programs[0]?.id ?? null;
  return { programs, program: id ? await strengthRepo.load(id) : null };
}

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

/** Phone: read-only plan vs done for one week (#2053). Same core functions as the web execution view. */
export function WeekExecutionScreen() {
  const [programId, setProgramId] = useState<string | null>(null);
  const [week, setWeek] = useState<number | null>(null);
  const { data, failed, reload } = useLocalData(() => loadAll(programId), programId ?? "");

  if (failed) return <Screen><LoadErrorState onRetry={reload} /></Screen>;
  if (data === null) return <Screen><LoadingState label={t("strength.execution.loading")} /></Screen>;
  if (data.program === null) {
    // No active plan is the main case for bringing in past history, so the import link is here too.
    return (
      <Screen>
        <EmptyState icon="plan" variant="page" title={t("strength.execution.emptyTitle")} text={t("strength.execution.emptyText")} />
        <TextLink label={t("strength.history.title")} onPress={() => router.push("/silownia-historia")} underline />
      </Screen>
    );
  }
  const loaded = data.program;
  const weeks = [...new Set(loaded.sessions.map((s) => s.session.week))].sort((a, b) => a - b);
  const withLogs = weeks.filter((w) => loaded.sessions.some((s) => s.session.week === w && s.items.some((i) => i.log !== null)));
  const current = week !== null && weeks.includes(week) ? week : (withLogs[withLogs.length - 1] ?? weeks[0] ?? 1);
  const sessions = loaded.sessions.filter((s) => s.session.week === current);
  const summary = weekExecutionSummary(sessions);
  const anyLog = sessions.some((s) => s.items.some((i) => i.log !== null));
  const volumes = tonnageByWeek(weeks.map((n) => ({ week: n, sessions: loaded.sessions.filter((s) => s.session.week === n) })));
  const unit = weekStripUnit(volumes);
  const lighter = lighterWeeks(volumes);
  const currentLighter = lighter[volumes.findIndex((v) => v.week === current)] ?? null;

  return (
    <Screen>
      <AppText tone="muted">{t("strength.mobile.weekLead")}</AppText>
      <TextLink label={t("strength.history.title")} onPress={() => router.push("/silownia-historia")} underline />
      {data.programs.length > 1 ? (
        <Chips
          label={t("strength.athlete.programs")}
          options={data.programs.map((p) => ({ value: p.id, label: p.title }))}
          value={loaded.program.id}
          onChange={(id) => { setProgramId(id); setWeek(null); }}
        />
      ) : (
        <AppText variant="title">{loaded.program.title}</AppText>
      )}
      <Chips
        label={t("strength.execution.weeks")}
        options={weeks.map((n) => ({ value: String(n), label: t("strength.execution.week", { n }) }))}
        value={String(current)}
        onChange={(v) => setWeek(Number(v))}
      />
      {volumes.length > 1 ? (
        <Card>
          <AppText variant="title">{t("strength.execution.stripTitle")}</AppText>
          {volumes.map((v, i) => {
            const pct = lighter[i];
            const text = unit === "kg"
              ? t("strength.execution.stripKg", { n: v.week, done: Math.round(v.done.tonnageKg), planned: Math.round(v.planned.tonnageKg) })
              : t("strength.execution.stripSets", { n: v.week, done: v.done.sets, planned: v.planned.sets });
            return (
              <AppText key={v.week} variant={v.week === current ? "label" : undefined}>
                {text}{pct !== null && pct !== undefined ? ` · ${t("strength.execution.lighter", { pct })}` : ""}
              </AppText>
            );
          })}
        </Card>
      ) : null}
      <Card>
        <AppText variant="title">{t("strength.execution.summaryTitle", { n: current })}{currentLighter !== null ? ` — ${t("strength.execution.lighter", { pct: currentLighter })}` : ""}</AppText>
        <AppText>{t("strength.execution.sessionsDone", { done: summary.sessionsDone, total: summary.sessions })}</AppText>
        <AppText>{t("strength.execution.setsDone", { done: summary.done.sets, planned: summary.planned.sets })}</AppText>
        {summary.planned.tonnageKg > 0 ? (
          <AppText>{t("strength.execution.tonnage", { done: Math.round(summary.done.tonnageKg), planned: Math.round(summary.planned.tonnageKg) })}</AppText>
        ) : null}
        {summary.changed > 0 ? <AppText>{t("strength.execution.changedCount", { count: summary.changed })}</AppText> : null}
        {summary.skipped > 0 ? <AppText>{t("strength.execution.skippedCount", { count: summary.skipped })}</AppText> : null}
        {!anyLog ? <AppText variant="caption" tone="muted">{t("strength.execution.nothingLogged")}</AppText> : null}
      </Card>
      {sessions.map(({ session, items }) => (
        <Card key={session.id}>
          <AppText variant="title">{t("strength.execution.sessionLabel", { label: session.label })}</AppText>
          {executionRows(items).map((row) => (
            <Row key={row.prescription.id} row={row} />
          ))}
        </Card>
      ))}
      <StrengthVolumeCard />
    </Screen>
  );
}

function Row({ row }: { row: ExecutionRow }) {
  const { c } = useAppTheme();
  const { prescription: rx, log, comparison } = row;
  const border = row.tone === "ok" ? c.ok : row.tone === "changed" ? c.warn : c.line;
  const planLine = formatPrescription({ repsText: rx.repsText, sets: rx.sets, rir: rx.rir, tempo: rx.tempo, restText: rx.restText });
  const loadLine = rx.loadText.trim() === "" ? "" : ` · ${formatLoad(rx.loadText)}`;
  const doneSets = (log?.sets ?? []).filter((s) => s.done).sort((a, b) => a.setNo - b.setNo);
  const diffs = comparison.differences.map((d) => t(DIFF_KEY[d])).join(t("strength.execution.differencesSep"));
  const note = log?.athleteNote.trim() ?? "";
  const reply = log?.coachReply.trim() ?? "";
  return (
    <View
      accessible
      accessibilityLabel={`${rx.exercise}. ${statusLabel(row)}`}
      style={{ minHeight: 44, gap: space.xs, borderLeftWidth: 4, borderLeftColor: border, borderRadius: radius.control, paddingLeft: space.sm, paddingVertical: space.xs }}
    >
      <AppText variant="label">{rx.exercise || "—"}</AppText>
      <Badge tone={TONE_BADGE[row.tone]}>{statusLabel(row)}</Badge>
      <AppText variant="caption" tone="muted">{t("strength.execution.plan")}: {planLine}{loadLine}</AppText>
      {log !== null && row.tone !== "skipped" ? (
        <>
          <AppText variant="caption">{t("strength.execution.setsOf", { done: comparison.doneSets, planned: comparison.plannedSets })}</AppText>
          {diffs !== "" ? <AppText variant="caption" tone="warn">{t("strength.execution.differences", { list: diffs })}</AppText> : null}
          {doneSets.map((s) => <AppText key={`${s.setNo}-${s.side ?? ""}`} variant="caption" tone="muted">{setLine(s)}</AppText>)}
        </>
      ) : null}
      {note !== "" ? <AppText variant="caption">{t("strength.execution.athleteNote")}: {note}</AppText> : null}
      {reply !== "" ? <AppText variant="caption" tone="muted">{t("strength.execution.replyLabel")}: {reply}</AppText> : null}
    </View>
  );
}
