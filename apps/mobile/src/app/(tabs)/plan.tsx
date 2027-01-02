import { useState } from "react";
import { View } from "react-native";
import { addDays, startOfWeek, weekDates } from "@wydolni/core/calendar";
import { blockPeakKm, generateBlock, MIN_BASE_KM } from "@wydolni/core/generator";
import { plannedMoveOptions } from "@wydolni/core/week-missed";
import { dayHrLimit, formatKm, formatWorkKm, isFittedDay, parseWorkKm, planWeekViolations, type StoredPlanDay, weekNumbers } from "@wydolni/core/plan-week";
import { catalogCodeFromId, phaseFromDb, planDayKm, type PlanDayRow } from "@wydolni/data/plan";
import { raceKm, type RaceRow } from "@wydolni/data/races";
import { space } from "@wydolni/ui-tokens";
import { t, tp } from "@wydolni/ui-tokens/i18n";
import { AvailablePlanCard } from "@/components/plan/AvailablePlanCard";
import { AdaptPlanCard } from "@/components/plan/AdaptPlanCard";
import { PausePlanCard } from "@/components/plan/PausePlanCard";
import { PlanSummaryCard } from "@/components/plan/PlanSummaryCard";
import { sharePlanWeekIcs } from "@/components/plan/exportPlanIcs";
import { useStrengthOn } from "@/lib/coaching";
import { GymInviteCard } from "@/components/strength/GymInviteCard";
import { toAdaptDay } from "@/components/plan/adapt";
import { type Athlete, loadAthlete, repos, useLocalData } from "@/components/plan/data";
import { dayMonth, parseDecimal, weekdayShort } from "@/components/plan/format";
import { isRaceDay, PlanDayItem } from "@/components/plan/PlanDayItem";
import { WeekRampNote } from "@/components/plan/WeekRampNote";
import { Notice } from "@/components/ui/Notice";
import { Row } from "@/components/ui/Row";
import { Segmented } from "@/components/ui/Segmented";
import { Stat } from "@/components/ui/Stat";
import { AppText } from "@/components/ui/AppText";
import { LoadingState } from "@/components/ui/LoadingState";
import { LoadErrorState } from "@/components/ui/LoadErrorState";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ErrorText } from "@/components/ui/ErrorText";
import { Field } from "@/components/ui/Field";
import { ScreenRefresh } from "@/components/ui/ScreenRefresh";
import { UpdatedLine } from "@/components/ui/UpdatedLine";
import { useMarkPlanSeen } from "@/components/coach/useCoachTalk";
import { Screen } from "@/components/ui/Screen";
import { useAppTheme } from "@/theme";

const stored = (row: PlanDayRow): StoredPlanDay => ({
  date: row.day,
  unit: catalogCodeFromId(row.catalog_unit_id),
  distanceKm: planDayKm(row),
  work: parseWorkKm(row.intensity),
  fitted: isFittedDay(row.intensity),
  kind: isRaceDay(row) ? "race" : "run",
  phase: phaseFromDb(row.phase),
});

function Generator({ athlete, races, today, onSaved }: { athlete: Athlete; races: RaceRow[]; today: string; onSaved: (start: string) => void }) {
  const targets = races.filter((r) => r.race_date > today && r.status === "planned");
  const race = targets.find((r) => r.priority === "A") ?? targets[0];
  const [open, setOpen] = useState(false);
  const [base, setBase] = useState("");
  const [days, setDays] = useState<"4" | "5" | "6">("5");
  const km = parseDecimal(base);
  const ok = km !== null && km >= MIN_BASE_KM && km <= 150;
  if (!open) return <Button label={t("plan.generator.open")} onPress={() => setOpen(true)} />;
  const block =
    race && ok
      ? generateBlock({
          race: { date: race.race_date, distanceKm: raceKm(race), name: race.name, priority: race.priority, id: race.id },
          today,
          level: athlete.level,
          baseWeeklyKm: km,
          daysPerWeek: Number(days) as 4 | 5 | 6,
          ...(athlete.zones.t10k ? { t10k: athlete.zones.t10k } : {}),
          otherRaces: targets
            .filter((r) => r.id !== race.id)
            .map((r) => ({ date: r.race_date, distanceKm: raceKm(r), name: r.name, priority: r.priority, id: r.id })),
        })
      : null;

  async function save() {
    if (!block || !race || block.days.length === 0) return;
    await repos.plan.replacePlanned(
      block.start,
      block.end,
      block.days.map((d) => ({
        day: d.date,
        unit: d.kind === "race" ? null : (d.unit ?? null),
        title: d.title,
        description: d.description,
        distanceKm: d.distanceKm,
        intensity: formatWorkKm(d.workKm) || null,
        hrLimit: d.kind === "race" ? null : dayHrLimit(d.unit, athlete.zones.hr?.zones),
        phase: d.phase,
        raceId: d.kind === "race" ? (d.raceId ?? race.id) : null,
      })),
    );
    setOpen(false);
    onSaved(block.start);
  }

  return (
    <Card>
      <AppText variant="title">{t("plan.generator.title")}</AppText>
      <AppText tone="muted">{t("plan.generator.lead")}</AppText>
      {!race ? (
        <AppText>{t("plan.generator.noRaces")}</AppText>
      ) : (
        <>
          <AppText variant="label">
            {race.priority} · {race.name} · {dayMonth(race.race_date)}
          </AppText>
          <Field
            label={t("plan.generator.baseKm")}
            hint={t("plan.generator.baseKmHint")}
            keyboardType="decimal-pad"
            numeric
            value={base}
            onChangeText={setBase}
            error={base !== "" && !ok ? t("plan.generator.baseKmError", { min: MIN_BASE_KM }) : undefined}
          />
          <Segmented
            label={t("plan.generator.days")}
            value={days}
            options={[
              { value: "4", label: "4" },
              { value: "5", label: "5" },
              { value: "6", label: "6" },
            ]}
            onChange={setDays}
          />
          {block ? (
            block.weeks.length === 0 ? (
              <AppText>{t("plan.generator.tooClose")}</AppText>
            ) : (
              <>
                <AppText>
                  {tp("plan.generator.weeks", block.weeks.length)} · {t("plan.generator.starts", { date: dayMonth(block.start) })} ·{" "}
                  {t("plan.generator.peak", { km: formatKm(blockPeakKm(block.weeks)) })}
                </AppText>
                <AppText variant="number" tone="muted">
                  {block.weeks.map((w) => `${w.phase} ${formatKm(w.volumeKm)}`).join(" · ")}
                </AppText>
                <AppText tone={block.violations.length === 0 ? "ok" : "warn"}>
                  {block.violations.length === 0 ? t("plan.generator.noViolations") : block.violations.map((v) => v.message).join("\n")}
                </AppText>
                <Button label={t("plan.generator.save")} onPress={save} />
              </>
            )
          ) : null}
        </>
      )}
      <Button label={t("plan.generator.close")} variant="ghost" onPress={() => setOpen(false)} />
    </Card>
  );
}

export default function PlanScreen() {
  useMarkPlanSeen();
  const { c } = useAppTheme();
  const [icsNote, setIcsNote] = useState<string | null>(null);
  const { on: strengthOn } = useStrengthOn();
  const [anchor, setAnchor] = useState<string | null>(null);
  const { data, today, failed, reload, refresh, refreshing, refreshFailed, updatedAt } = useLocalData(async (day) => {
    const dates = weekDates(anchor ?? day);
    const [athlete, races, days, executed] = await Promise.all([
      loadAthlete(day),
      repos.races.list(),
      repos.plan.listRange(addDays(dates[0]!, -7), dates[6]!),
      repos.plan.executed(dates[0]!, dates[6]!),
    ]);
    return { athlete, races, days, executed, dates };
  }, anchor ?? "");
  if (!data || !today) {
    return (
      <Screen>
        {failed ? <LoadErrorState onRetry={reload} /> : <LoadingState shape="cards" />}
      </Screen>
    );
  }
  const { dates } = data;
  const adaptDays = data.days.map(toAdaptDay);
  const doneDates = data.executed.map((e) => e.date);
  const inWeek = data.days.filter((d) => d.day >= dates[0]! && d.status !== "skipped");
  const prev = data.days.filter((d) => d.day < dates[0]! && d.status !== "skipped");
  const violations = planWeekViolations(inWeek.map(stored), prev.map(stored), data.athlete.level);
  const n = weekNumbers(
    data.days.filter((d) => d.day >= dates[0]!).map((d) => ({ ...stored(d), status: d.status })),
    data.executed,
  );

  return (
    <Screen refreshControl={<ScreenRefresh refreshing={refreshing} onRefresh={refresh} />}>
      {updatedAt !== null && refreshFailed ? <UpdatedLine updatedAt={updatedAt} refreshFailed /> : null}
      <GymInviteCard />
      <Generator
        athlete={data.athlete}
        races={data.races}
        today={today}
        onSaved={(start) => {
          setAnchor(start);
          reload();
        }}
      />
      <Row>
        <Button label="‹" variant="secondary" accessibilityLabel={t("plan.view.prevWeek")} onPress={() => setAnchor(addDays(startOfWeek(anchor ?? today), -7))} />
        <Button label={t("plan.view.today")} variant="secondary" onPress={() => setAnchor(null)} />
        <Button label="›" variant="secondary" accessibilityLabel={t("plan.view.nextWeek")} onPress={() => setAnchor(addDays(startOfWeek(anchor ?? today), 7))} />
        <AppText variant="label">{t("plan.week.range", { from: dayMonth(dates[0]!), to: dayMonth(dates[6]!) })}</AppText>
      </Row>
      <Card>
        <AppText variant="title">{t("plan.week.numbers")}</AppText>
        <Row>
          <Stat grid label={t("plan.week.plannedKm")} value={`${formatKm(n.plannedKm)} km`} />
          <Stat grid label={t("plan.week.doneKm")} value={`${formatKm(n.doneKm)} km`} />
          <Stat grid label={t("plan.week.sessions")} value={t("plan.week.sessionsValue", { done: n.doneSessions, total: n.sessions })} />
          <Stat grid label={t("plan.week.long")} value={n.longKm > 0 ? `${formatKm(n.longKm)} km` : "—"} />
        </Row>
        {violations.length > 0 ? (
          <Notice>
            <AppText variant="label">{t("plan.week.violations")}</AppText>
            {violations.map((v, i) => (
              <AppText key={i}>• {v.message}</AppText>
            ))}
          </Notice>
        ) : inWeek.length > 0 ? (
          <AppText tone="ok">{t("plan.week.ok")}</AppText>
        ) : (
          <AppText tone="muted">{t("plan.week.empty")}</AppText>
        )}
        <Button
          label={t("plan.week.ics.share")}
          variant="secondary"
          onPress={async () => {
            const result = await sharePlanWeekIcs(data.days, { from: dates[0]!, to: dates[6]! }, { strength: strengthOn });
            setIcsNote(
              result.kind === "empty"
                ? t("plan.week.ics.empty")
                : result.kind === "unavailable"
                  ? t("plan.week.ics.unavailable")
                  : result.kind === "error"
                    ? t("plan.week.ics.error")
                    : null,
            );
          }}
        />
        {icsNote ? <ErrorText>{icsNote}</ErrorText> : null}
      </Card>
      <PlanSummaryCard today={today} />
      <WeekRampNote weekStart={dates[0]!} today={today} />
      <AdaptPlanCard today={today} onApplied={reload} />
      <PausePlanCard today={today} onApplied={reload} />
      <AvailablePlanCard
        today={today}
        plannedDays={data.days.filter((d) => d.day >= dates[0]! && d.day <= dates[6]! && d.status !== "skipped").length}
        onApplied={reload}
      />
      {dates.map((date) => {
        const rows = data.days.filter((d) => d.day === date);
        const done = data.executed.find((e) => e.date === date);
        return (
          <Card key={date} style={date === today ? { borderWidth: 2, borderColor: c.accent } : undefined}>
            <AppText variant="label">
              {weekdayShort(date)} {dayMonth(date)}
            </AppText>
            {rows.length === 0 ? <AppText tone="muted">{t("plan.week.rest")}</AppText> : null}
            <View style={{ gap: space.lg }}>
              {rows.map((row, i) => (
                <PlanDayItem
                  key={row.id}
                  row={row}
                  athlete={data.athlete}
                  executedKm={i === 0 && done ? done.distanceKm : null}
                  raceName={data.races.find((r) => r.id === row.race_id)?.name}
                  onChanged={reload}
                  moveOptions={plannedMoveOptions(adaptDays, { id: row.id, today, doneDates })}
                />
              ))}
            </View>
          </Card>
        );
      })}
    </Screen>
  );
}
