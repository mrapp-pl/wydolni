import { useState } from "react";
import { Alert, Pressable, View } from "react-native";
import { router } from "expo-router";
import { dayRange } from "@wydolni/core/calendar";
import { withoutOpenDay } from "@wydolni/core/local-day";
import { HEALTH_GOAL_KINDS } from "@wydolni/core/consent-scope";
import { energyPicture } from "@wydolni/core/goal-plan";
import { weightGoalPlanForWeek } from "@wydolni/data/goal-energy";
import {
  GAIN_RATE_OPTIONS,
  LOSS_RATE_OPTIONS,
  type GoalIssue,
  type WeightDirection,
  dailyGoalProgress,
  defaultRatePct,
  minWeightForBmi,
  validateSimpleGoal,
  weeklyKmProgress,
} from "@wydolni/core/goals";
import { HABIT_DEFAULTS, HABIT_KINDS, type HabitKind } from "@wydolni/core/habits";
import { GOAL_KIND_DB, GoalValidationError } from "@wydolni/data/goals";
import { borderWidth, layout, space } from "@wydolni/ui-tokens";
import { t, tp, type MessageKey } from "@wydolni/ui-tokens/i18n";
import { attempt } from "@wydolni/data/attempt";
import { goalRepos, loadGoals, type GoalsData } from "@/components/goals/data";
import { ConsentGate } from "@/components/legal/ConsentGate";
import { useConsents } from "@/components/legal/useConsents";
import { Bar, Chips, fmt, Note } from "@/components/nutrition/parts";
import { useLocalData } from "@/components/plan/data";
import { dayMonth, parseDecimal } from "@/components/plan/format";
import { Row } from "@/components/ui/Row";
import { Stat } from "@/components/ui/Stat";
import { AppText } from "@/components/ui/AppText";
import { LoadingState } from "@/components/ui/LoadingState";
import { LoadErrorState } from "@/components/ui/LoadErrorState";
import { Button } from "@/components/ui/Button";
import { ErrorText } from "@/components/ui/ErrorText";
import { Checkbox } from "@/components/ui/Checkbox";
import { Card } from "@/components/ui/Card";
import { Field } from "@/components/ui/Field";
import { Icon } from "@/components/ui/Icon";
import { ScreenRefresh } from "@/components/ui/ScreenRefresh";
import { UpdatedLine } from "@/components/ui/UpdatedLine";
import { Screen } from "@/components/ui/Screen";
import { useToast } from "@/components/ui/Toast";
import { useAppTheme } from "@/theme";
import { round1 } from "@wydolni/core/round";
import { formatDecimalTrim } from "@wydolni/core/calculators";

const dateLong = (day: string, today: string) => (day.slice(0, 4) === today.slice(0, 4) ? dayMonth(day) : `${dayMonth(day)} ${day.slice(0, 4)}`);

function Issues({ issues }: { issues: GoalIssue[] }) {
  return (
    <>
      {issues.map((i) => (
        <Note key={i.code} text={`${i.severity === "block" ? "✕" : "!"} ${i.message}`} tone={i.severity === "block" ? "bad" : "warn"} />
      ))}
    </>
  );
}

function WeightForm({ goals, today, onDone }: { goals: GoalsData; today: string; onDone: (saved: boolean) => void }) {
  const body = goals.data.body!;
  const currentKg = energyPicture(goals.data.days, body, today).currentKg!;
  const [direction, setDirection] = useState<WeightDirection>(goals.weight?.direction ?? "lose");
  const [target, setTarget] = useState(goals.weight ? formatDecimalTrim(goals.weight.row.target_value, 2) : "");
  const [rate, setRate] = useState(String(goals.weight?.row.rate_pct_per_week ?? defaultRatePct("lose")));
  const [error, setError] = useState<string | null>(null);
  const rates = direction === "gain" ? GAIN_RATE_OPTIONS : LOSS_RATE_OPTIONS;
  const rateValue = direction === "maintain" ? 0 : (rates as readonly number[]).includes(Number(rate)) ? Number(rate) : defaultRatePct(direction);
  const targetKg = direction === "maintain" ? round1(currentKg) : parseDecimal(target);
  const preview =
    targetKg !== null
      ? weightGoalPlanForWeek({ goal: { direction, startKg: currentKg, targetKg, ratePctPerWeek: rateValue }, days: goals.data.days, body, today }, goals.week)
      : null;
  const issues = preview?.check?.issues ?? [];
  const blocked = targetKg === null || issues.some((i) => i.severity === "block");

  async function save() {
    if (blocked || targetKg === null) return;
    try {
      await goalRepos.goals.saveWeight({ direction, startKg: currentKg, targetKg, ratePctPerWeek: rateValue, heightCm: body.heightCm, ageYears: body.ageYears, startDate: today });
      onDone(true);
    } catch (err) {
      setError(err instanceof GoalValidationError ? err.message : t("goals.simple.saveError"));
    }
  }

  return (
    <View style={{ gap: space.md }}>
      <Chips
        label={t("goals.weight.direction")}
        value={direction}
        options={(["lose", "maintain", "gain"] as const).map((d) => ({ value: d, label: t(`goals.directions.${d}`) }))}
        onChange={(d) => {
          setDirection(d);
          setRate(String(defaultRatePct(d)));
        }}
      />
      <AppText>
        {t("goals.weight.current")}: <AppText variant="number">{fmt(currentKg, 1)} kg</AppText>
      </AppText>
      {direction !== "maintain" ? (
        <>
          <Field
            label={t("goals.weight.target")}
            keyboardType="decimal-pad"
            numeric
            value={target}
            onChangeText={setTarget}
            hint={t("goals.weight.targetHint", { min: fmt(minWeightForBmi(body.heightCm), 1) })}
          />
          <Chips
            label={t("goals.weight.rate")}
            value={String(rateValue)}
            options={rates.map((r) => ({ value: String(r), label: t("goals.weight.rateOption", { pct: fmt(r, 2), kg: fmt((r * currentKg) / 100, 2) }) }))}
            onChange={setRate}
          />
        </>
      ) : null}
      <Issues issues={issues} />
      {preview?.target && !blocked ? (
        <Row>
          <Stat grid label={t("goals.weight.dailyKcal")} value={`${fmt(preview.target.kcal, 0)} kcal`} />
          {preview.forecast?.planned.date ? <Stat grid label={t("goals.weight.forecastPlanned")} value={dateLong(preview.forecast.planned.date, today)} /> : null}
        </Row>
      ) : null}
      {error ? <Note text={error} tone="bad" /> : null}
      <Row>
        <Button label={t("goals.weight.save")} disabled={blocked} onPress={save} />
        {goals.weight ? <Button label={t("goals.weight.cancel")} variant="ghost" onPress={() => onDone(false)} /> : null}
      </Row>
    </View>
  );
}

function WeightCard({ goals, today, reload }: { goals: GoalsData; today: string; reload: () => void }) {
  const [editing, setEditing] = useState(false);
  const hasWeight = goals.data.days.some((d) => typeof d.weightKg === "number");
  if (!hasWeight || !goals.data.body) {
    return (
      <Card>
        <AppText variant="title">{t("goals.weight.title")}</AppText>
        <Note text={!hasWeight ? t("goals.weight.noWeight") : t("goals.weight.noBody")} />
        <Button label={t("goals.openNutrition")} variant="secondary" onPress={() => router.navigate("/zywienie")} />
      </Card>
    );
  }
  const w = goals.weight;
  if (!w || editing) {
    return (
      <Card>
        <AppText variant="title">{w ? t("goals.weight.change") : t("goals.weight.title")}</AppText>
        {!w ? <AppText tone="muted">{t("goals.weight.none")}</AppText> : null}
        <WeightForm
          goals={goals}
          today={today}
          onDone={(saved) => {
            setEditing(false);
            if (saved) reload();
          }}
        />
      </Card>
    );
  }
  const { plan, row } = w;
  const tdee = plan.tdee;
  const limited = plan.target?.limited && plan.target.floor ? t(`goals.weight.limited.${plan.target.floor}` as MessageKey) : null;
  return (
    <Card>
      <Row>
        <AppText variant="title" style={{ flex: 1 }}>
          {t("goals.weight.title")}
        </AppText>
        <AppText variant="caption" tone="muted">
          {t(`goals.directions.${w.direction}`)}
        </AppText>
      </Row>
      <Row>
        <Stat grid label={t("goals.weight.current")} value={plan.currentKg !== null ? `${fmt(plan.currentKg, 1)} kg` : "—"} />
        <Stat grid label={t("goals.today.goal")} value={`${fmt(row.target_value, 1)} kg`} />
      </Row>
      {plan.progress ? (
        <>
          <Bar value={plan.progress.fraction} tone="ok" />
          <AppText tone="muted">
            {plan.progress.reached ? t("goals.weight.reached") : t("goals.weight.remaining", { kg: fmt(plan.progress.remainingKg, 1) })}
          </AppText>
        </>
      ) : null}
      <Row>
        {plan.target ? <Stat grid label={t("goals.weight.dailyKcal")} value={`${fmt(plan.target.kcal, 0)} kcal`} /> : null}
        {tdee.tdee !== null ? <Stat grid label={t("goals.weight.tdee")} value={`${fmt(tdee.tdee, 0)} kcal`} /> : null}
      </Row>
      <AppText variant="caption" tone="muted">
        {t(`goals.weight.source.${tdee.source}` as MessageKey)}
        {plan.target ? ` · ${t("goals.weight.dailyKcalSub")}` : ""}
      </AppText>
      {plan.forecast ? (
        <View style={{ gap: 2 }}>
          <AppText>
            {t("goals.weight.forecastPlanned")}:{" "}
            {plan.forecast.planned.date
              ? dateLong(plan.forecast.planned.date, today)
              : plan.realistic && plan.realistic.deficitPerDay < 1
                ? t("goals.weight.forecastNoDeficit")
                : t("goals.weight.forecastNone")}
          </AppText>
          <AppText>
            {t("goals.weight.forecastTrend")}:{" "}
            {tdee.trendKgPerWeek === null ? t("goals.weight.forecastUnknown") : plan.forecast.trend.date ? dateLong(plan.forecast.trend.date, today) : t("goals.weight.forecastNone")}
          </AppText>
          {plan.realistic && plan.realistic.deficitPerDay < plan.realistic.plannedDeficitPerDay - 10 ? (
            <AppText variant="caption" tone="muted">
              {t("goals.weight.realistic", {
                real: fmt(plan.realistic.deficitPerDay, 0),
                planned: fmt(plan.realistic.plannedDeficitPerDay, 0),
                kg: fmt(-plan.realistic.weeklyChangeKg, 2),
              })}
            </AppText>
          ) : null}
        </View>
      ) : null}
      <Issues issues={plan.warnings} />
      {limited ? <Note text={limited} /> : null}
      <Row>
        <Button label={t("goals.weight.change")} variant="secondary" onPress={() => setEditing(true)} />
        <Button
          label={t("goals.weight.end")}
          variant="ghost"
          onPress={async () => {
            await goalRepos.goals.setStatus(row.id, "archived");
            reload();
          }}
        />
      </Row>
    </Card>
  );
}

type SimpleKind = "steps" | "sleep" | "weeklyKm";

/** `health` — zgoda na Dane o zdrowiu; bez niej tylko km/tydz. (kroki i sen to dane z regeneracji). */
function SimpleGoalsCard({ goals, today, reload, health }: { goals: GoalsData; today: string; reload: () => void; health: boolean }) {
  const [editing, setEditing] = useState<SimpleKind | null>(null);
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const week = new Set(dayRange(today, 7));
  const recent = withoutOpenDay(goals.data.days.filter((d) => week.has(d.day)), today);

  async function save(kind: SimpleKind) {
    const target = parseDecimal(value) ?? Number.NaN;
    const issue = validateSimpleGoal(kind, target);
    if (issue) return setError(issue.message);
    try {
      await goalRepos.goals.saveSimple({ kind, target, startDate: today });
    } catch (err) {
      return setError(err instanceof GoalValidationError ? err.message : t("goals.simple.saveError"));
    }
    setEditing(null);
    reload();
  }

  return (
    <Card>
      <AppText variant="title">{t("goals.simple.title")}</AppText>
      {!health ? <AppText tone="muted">{t("legal.gate.healthGoalsHidden")}</AppText> : null}
      {(["steps", "sleep", "weeklyKm"] as const)
        .filter((kind) => health || !HEALTH_GOAL_KINDS.includes(GOAL_KIND_DB[kind]))
        .map((kind) => {
        const row = goals.active.find((g) => g.kind === GOAL_KIND_DB[kind]) ?? null;
        let progress: { fraction: number; text: string } | null = null;
        if (row && kind !== "weeklyKm") {
          const p = dailyGoalProgress(recent.map((d) => (kind === "steps" ? d.steps : d.sleepHours)), row.target_value);
          progress =
            p.average === null
              ? { fraction: 0, text: t("goals.simple.noData") }
              : { fraction: p.fraction, text: t("goals.simple.average7", { value: kind === "steps" ? fmt(p.average, 0) : `${fmt(p.average, 1)} h` }) };
        } else if (row) {
          const p = weeklyKmProgress(goals.weekKm, row.target_value);
          progress = { fraction: p.fraction, text: t("goals.simple.weekDone", { value: fmt(p.doneKm, 1) }) };
        }
        return (
          <View key={kind} style={{ gap: space.sm }}>
            <Row>
              <View style={{ flex: 1 }}>
                <AppText variant="caption" tone="muted">
                  {t(`goals.kinds.${kind}`)}
                </AppText>
                <AppText variant="label">{row ? t(`goals.simple.target.${kind}`, { value: fmt(row.target_value, kind === "steps" ? 0 : 1) }) : "—"}</AppText>
              </View>
              {editing !== kind ? (
                <Button
                  label={row ? t("goals.simple.edit") : t("goals.simple.add")}
                  variant="secondary"
                  onPress={() => {
                    setEditing(kind);
                    setValue(row ? formatDecimalTrim(row.target_value, 2) : "");
                    setError(null);
                  }}
                />
              ) : null}
            </Row>
            {progress ? (
              <>
                <Bar value={progress.fraction} tone="ok" />
                <AppText variant="caption" tone="muted">
                  {progress.text}
                </AppText>
              </>
            ) : null}
            {editing === kind ? (
              <>
                <Field label={t(`goals.simple.value.${kind}`)} keyboardType="decimal-pad" numeric value={value} onChangeText={setValue} error={error ?? undefined} />
                <Row>
                  <Button label={t("goals.simple.save")} variant="secondary" onPress={() => save(kind)} />
                  <Button label={t("goals.simple.cancel")} variant="ghost" onPress={() => setEditing(null)} />
                </Row>
              </>
            ) : null}
          </View>
        );
      })}
    </Card>
  );
}

function HabitsCard({ goals, today, reload }: { goals: GoalsData; today: string; reload: () => void }) {
  const { c } = useAppTheme();
  const [adding, setAdding] = useState(false);
  const [kind, setKind] = useState<HabitKind>("steps");
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const toast = useToast();
  const [tickFailed, setTickFailed] = useState(false);
  const defaultName = (k: HabitKind) =>
    k === "custom" ? "" : t(`goals.habits.defaultName.${k}`, { target: HABIT_DEFAULTS[k] === null ? "" : fmt(HABIT_DEFAULTS[k]!, 1) });

  /** Drobne usunięcie: od razu, z „Cofnij” w toaście (kopia w pamięci przywraca nawyk i serię). */
  function removeHabit(id: string, habitName: string) {
    goalRepos.habits.removeWithSnapshot(id).then(
      (snapshot) => {
        reload();
        if (!snapshot) return;
        toast.show({
          message: t("goals.habits.removed", { name: habitName }),
          undoLabel: t("common.undo"),
          onUndo: () => void goalRepos.habits.restore(snapshot).then(reload, () => Alert.alert(t("goals.habits.restoreError"))),
        });
      },
      () => Alert.alert(t("goals.habits.removeError")),
    );
  }

  return (
    <Card>
      <AppText variant="title">{t("goals.habits.today")}</AppText>
      {goals.habits.length === 0 ? <AppText tone="muted">{t("goals.habits.none")}</AppText> : null}
      {goals.habits.map((s) => {
        const auto = s.done && !s.checked;
        return (
          <View key={s.habit.id} style={{ flexDirection: "row", alignItems: "center", gap: space.md, borderTopWidth: borderWidth.hairline, borderTopColor: c.line, paddingTop: space.sm }}>
            <Checkbox
              accessibilityLabel={s.habit.name}
              checked={s.done}
              disabled={auto}
              onChange={async () => {
                const result = await attempt(() => goalRepos.habits.setChecked(s.habit.id, today, !s.checked));
                setTickFailed(!result.ok);
                if (result.ok) reload();
              }}
            />
            <View style={{ flex: 1 }}>
              <AppText variant="label">{s.habit.name}</AppText>
              <AppText variant="caption" tone="muted">
                {auto ? `${t("goals.habits.auto")} · ` : ""}
                {s.streak.current > 0 ? tp("goals.habits.streak", s.streak.current) : t("goals.habits.last7", { count: s.streak.last7 })}
              </AppText>
            </View>
            <Button
              label={t("goals.habits.remove")}
              variant="danger"
              accessibilityLabel={`${t("goals.habits.remove")}: ${s.habit.name}`}
              onPress={() => removeHabit(s.habit.id, s.habit.name)}
            />
          </View>
        );
      })}
      {tickFailed ? <ErrorText>{t("common.saveError")}</ErrorText> : null}
      {adding ? (
        <View style={{ gap: space.md }}>
          <Chips label={t("goals.habits.kind")} value={kind} options={HABIT_KINDS.map((k) => ({ value: k, label: t(`goals.habits.kinds.${k}`) }))} onChange={setKind} />
          <Field label={t("goals.habits.name")} value={name} placeholder={defaultName(kind)} onChangeText={setName} maxLength={80} />
          {saveFailed ? <ErrorText>{t("common.saveError")}</ErrorText> : null}
          <Row>
            <Button
              label={t("goals.habits.add")}
              variant="secondary"
              disabled={saving || (name.trim() || defaultName(kind)).length === 0}
              onPress={async () => {
                if (saving) return;
                setSaving(true);
                setSaveFailed(false);
                try {
                  await goalRepos.habits.add({ name: name.trim() || defaultName(kind), kind });
                } catch {
                  setSaveFailed(true);
                  setSaving(false);
                  return;
                }
                setSaving(false);
                setAdding(false);
                setName("");
                reload();
              }}
            />
            <Button label={t("goals.simple.cancel")} variant="ghost" onPress={() => setAdding(false)} />
          </Row>
        </View>
      ) : (
        <Button label={t("goals.habits.add")} variant="secondary" onPress={() => setAdding(true)} />
      )}
    </Card>
  );
}

/**
 * Cele (uproszczona wersja web): cel wagowy z prognozą, kroki/sen/km, nawyki na dziś. Waga, kroki i sen to Dane
 * o zdrowiu — bez zgody `health_data` karta wagi pokazuje bramkę, a z celów prostych zostaje km/tydz.
 */
export default function GoalsScreen() {
  const { data, today, failed, reload, refresh, refreshing, refreshFailed, updatedAt } = useLocalData(loadGoals);
  const { states } = useConsents();
  const { c } = useAppTheme();
  if (!data || !today || !states) {
    return (
      <Screen>
        {failed ? <LoadErrorState onRetry={reload} /> : <LoadingState shape="cards" />}
      </Screen>
    );
  }
  return (
    <Screen refreshControl={<ScreenRefresh refreshing={refreshing} onRefresh={refresh} />}>
      {updatedAt !== null && refreshFailed ? <UpdatedLine updatedAt={updatedAt} refreshFailed /> : null}
      <AppText tone="muted">{t("goals.lead")}</AppText>
      <Pressable
        accessibilityRole="link"
        onPress={() => router.push("/trendy")}
        style={{ flexDirection: "row", alignItems: "center", gap: space.sm, minHeight: layout.touch }}
      >
        <Icon name="trends" size={20} color={c.ink} />
        <AppText variant="label" style={{ flex: 1 }}>
          {t("goals.openTrends")}
        </AppText>
        <Icon name="chevronRight" size={18} color={c.muted} />
      </Pressable>
      <ConsentGate purpose="health_data">
        <WeightCard goals={data} today={today} reload={reload} />
      </ConsentGate>
      <HabitsCard goals={data} today={today} reload={reload} />
      <SimpleGoalsCard goals={data} today={today} reload={reload} health={states.health_data.granted} />
      <AppText variant="caption" tone="muted">
        {t("goals.disclaimer")} {t("goals.support")}
      </AppText>
    </Screen>
  );
}
