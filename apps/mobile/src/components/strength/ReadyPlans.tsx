import { useRef, useState } from "react";
import { router } from "expo-router";
import { View } from "react-native";
import { addDays } from "@wydolni/core/calendar";
import { parseRaceDate } from "@wydolni/core/race-week";
import {
  DEFAULT_READY_WEEKDAYS,
  placeReadySessions,
  scheduleReadyPlan,
  weekdaysFit,
  type ReadySkip,
  type ScheduledReadySession,
} from "@wydolni/core/strength-ready-days";
import { readyPlan, readyPlanFor, readySessionMinutes, type ReadyNote, type ReadyPlan, type ReadyPlanChoice } from "@wydolni/core/strength-ready-plans";
import { formatPrescription } from "@wydolni/core/strength-notation";
import { dayAfterRunningPlans, freeTitle, loadReadyPlans, READY_START_LIMIT_DAYS, toWholePlan, type ReadyPlansData } from "@wydolni/data/strength-ready-save";
import { saveWholePlan, undoWholePlan } from "@wydolni/data/strength-whole-plan";
import { space } from "@wydolni/ui-tokens";
import { t, tp, type MessageKey } from "@wydolni/ui-tokens/i18n";
import { Chips } from "@/components/nutrition/parts";
import { toAdaptDay } from "@/components/plan/adapt";
import { repos, useLocalData } from "@/components/plan/data";
import { dayLabel, dayMonth, daySpan } from "@/components/plan/format";
import { AppText } from "@/components/ui/AppText";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Disclosure } from "@/components/ui/Disclosure";
import { ErrorText } from "@/components/ui/ErrorText";
import { Field } from "@/components/ui/Field";
import { DIGITS_WITH_PUNCTUATION } from "@/components/ui/keyboard";
import { LoadErrorState } from "@/components/ui/LoadErrorState";
import { LoadingState } from "@/components/ui/LoadingState";
import { Notice } from "@/components/ui/Notice";
import { Screen, type ScreenHandle } from "@/components/ui/Screen";
import { Segmented } from "@/components/ui/Segmented";
import { strengthRepo } from "./data";

const load = (today: string) =>
  loadReadyPlans(
    {
      strength: strengthRepo,
      runs: async (from, to) => (await repos.plan.listRange(from, to)).map(toAdaptDay),
      races: (from) => repos.races.upcoming(from),
    },
    today,
  );

const noteText = (notes: readonly ReadyNote[]) => notes.map((n) => t(`strength.ready.notes.${n}`)).join(" ");

/** Ready strength plans: three short answers, a preview with days, and an ordinary own plan after "Zacznij ten plan". */
export function ReadyPlansScreen() {
  const { data, today, failed, reload } = useLocalData(load);
  if (failed) return <Screen><LoadErrorState onRetry={reload} /></Screen>;
  if (data === null || today === null) return <Screen><LoadingState label={t("strength.ready.loading")} /></Screen>;
  return <Picker data={data} today={today} reload={reload} />;
}

type Outcome = { kind: "saved"; id: string; title: string; first: string | null } | { kind: "undone" } | { kind: "logged"; id: string };

const WEEKDAYS = ["1", "2", "3", "4", "5", "6", "7"] as const;

function Picker({ data, today, reload }: { data: ReadyPlansData; today: string; reload: () => void }) {
  const [choice, setChoice] = useState<ReadyPlanChoice>({ place: "home", level: "new", season: false });
  const [ownDays, setOwnDays] = useState(false);
  const [weekdays, setWeekdays] = useState<readonly [number, number]>(DEFAULT_READY_WEEKDAYS);
  const [startText, setStartText] = useState(today);
  const [together, setTogether] = useState(false);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const lock = useRef(false);
  const scroll = useRef<ScreenHandle>(null);

  const after = dayAfterRunningPlans(data.running, today);
  const waits = after !== null && !together;
  // The same two spellings as the other date fields on the phone.
  const typed = parseRaceDate(startText);
  const start = waits ? after : (typed ?? "");
  const latest = addDays(today, READY_START_LIMIT_DAYS);
  const startOk = waits || (typed !== null && typed >= today && typed <= latest);
  const daysOk = !ownDays || weekdaysFit(weekdays[0], weekdays[1]);

  const plan = readyPlan(readyPlanFor(choice));
  const placed =
    startOk && daysOk
      ? placeReadySessions({ start, weeks: plan.weeks, runs: data.runs, races: data.races, weekdays: ownDays ? weekdays : null, taken: data.taken })
      : null;
  const sessions = placed ? scheduleReadyPlan(plan, placed.days) : [];
  const name = t(`strength.ready.names.${plan.id}`);

  /** One save or undo at a time; a failure shows a message and keeps the screen as it was. */
  async function run(work: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError(false);
    try {
      await work();
      scroll.current?.scrollTo({ y: 0, animated: false });
    } catch {
      setError(true);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  const begin = () =>
    run(async () => {
      const title = freeTitle(name, data.titles, (n) => t("strength.ready.copyTitle", { title: name, n }));
      const id = await saveWholePlan(strengthRepo, toWholePlan(plan, sessions, title, start, data.library, noteText));
      setOutcome({ kind: "saved", id, title, first: sessions[0]?.date ?? null });
    });
  const undo = (id: string) =>
    run(async () => {
      const result = await undoWholePlan(strengthRepo, id);
      setOutcome(result === "removed" ? { kind: "undone" } : { kind: "logged", id });
      if (result === "removed") reload();
    });

  if (outcome?.kind === "saved" || outcome?.kind === "logged") {
    const saved = outcome.kind === "saved";
    return (
      <Screen scrollRef={scroll}>
        <Card>
          <AppText accessibilityRole="alert">{saved ? t("strength.ready.saved", { title: outcome.title }) : t("strength.ready.undoLogged")}</AppText>
          {saved && outcome.first !== null ? <AppText tone="muted">{t("strength.ready.savedFirst", { date: dayLabel(outcome.first) })}</AppText> : null}
          <Button label={t("strength.ready.savedOpen")} onPress={() => router.dismissTo({ pathname: "/silownia", params: { plan: outcome.id } })} />
          {saved ? <Button variant="ghost" disabled={busy} label={t("strength.ready.undo")} onPress={() => void undo(outcome.id)} /> : null}
          {error ? <ErrorText>{t("common.saveError")}</ErrorText> : null}
        </Card>
      </Screen>
    );
  }

  const many = data.running.length > 1;
  return (
    <Screen scrollRef={scroll}>
      {outcome?.kind === "undone" ? <AppText accessibilityRole="alert">{t("strength.ready.undone")}</AppText> : null}
      <AppText tone="muted">{t("strength.ready.lead")}</AppText>
      <Card>
        <Segmented
          label={t("strength.ready.place")}
          value={choice.place}
          options={(["home", "gym"] as const).map((v) => ({ value: v, label: t(`strength.ready.places.${v}`) }))}
          onChange={(place) => setChoice({ ...choice, place })}
        />
        <Segmented
          label={t("strength.ready.level")}
          value={choice.level}
          options={(["new", "regular"] as const).map((v) => ({ value: v, label: t(`strength.ready.levels.${v}`) }))}
          onChange={(level) => setChoice({ ...choice, level, season: level === "regular" && choice.season })}
        />
        {choice.level === "regular" ? (
          <Segmented
            label={t("strength.ready.length")}
            value={choice.season ? "season" : "build"}
            options={(["build", "season"] as const).map((v) => ({ value: v, label: t(`strength.ready.lengths.${v}`) }))}
            onChange={(v) => setChoice({ ...choice, season: v === "season" })}
          />
        ) : null}
        <Segmented
          label={t("strength.ready.days")}
          value={ownDays ? "own" : "auto"}
          options={(["auto", "own"] as const).map((v) => ({ value: v, label: t(`strength.ready.dayModes.${v}`) }))}
          onChange={(v) => setOwnDays(v === "own")}
        />
        {ownDays ? (
          <>
            {([0, 1] as const).map((n) => (
              <Chips
                key={n}
                label={t(n === 0 ? "strength.ready.dayFirst" : "strength.ready.daySecond")}
                value={String(weekdays[n])}
                options={WEEKDAYS.map((d) => ({ value: d as string, label: t(`plan.weekdayShort.d${d}` as MessageKey) }))}
                onChange={(d) => setWeekdays(n === 0 ? [Number(d), weekdays[1]] : [weekdays[0], Number(d)])}
              />
            ))}
            {daysOk ? null : <ErrorText>{t("strength.ready.daysTooClose")}</ErrorText>}
          </>
        ) : (
          <AppText variant="caption" tone="muted">{t(data.runs.length > 0 ? "strength.ready.daysByRuns" : "strength.ready.daysDefault")}</AppText>
        )}
        {data.running.length > 0 ? (
          <Notice>
            <AppText variant="label">
              {many
                ? t("strength.ready.existingMany", { titles: data.running.map((r) => t("strength.ready.quoted", { title: r.title })).join(", ") })
                : t("strength.ready.existingOne", { title: data.running[0]?.title ?? "" })}
            </AppText>
            <AppText>{t(after === null ? "strength.ready.existingBoth" : many ? "strength.ready.existingTextMany" : "strength.ready.existingText")}</AppText>
            {data.running.some((r) => r.coached) ? <AppText>{t("strength.ready.existingCoach")}</AppText> : null}
          </Notice>
        ) : null}
        {after !== null ? (
          <Segmented
            label={t("strength.ready.existingChoice")}
            value={together ? "both" : "after"}
            options={[
              { value: "after", label: t("strength.ready.existingChoices.after", { date: dayMonth(after) }) },
              { value: "both", label: t("strength.ready.existingChoices.both") },
            ]}
            onChange={(v) => setTogether(v === "both")}
          />
        ) : null}
        {waits ? null : (
          <Field
            label={t("strength.ready.start")}
            value={startText}
            onChangeText={setStartText}
            hint={t("journal.manual.dateHint")}
            error={startOk ? undefined : t("strength.ready.startInvalid", { to: dayMonth(latest) })}
            numeric
            keyboardType={DIGITS_WITH_PUNCTUATION}
            autoCorrect={false}
          />
        )}
      </Card>
      <Card>
        <AppText variant="title">{name}</AppText>
        <AppText variant="caption" tone="muted">{planMeta(plan)}</AppText>
        <AppText>{t(`strength.ready.about.${plan.id}`)}</AppText>
        <AppText variant="caption" tone="muted">{t(plan.id === "home" ? "strength.ready.effortHome" : "strength.ready.effort")}</AppText>
        {plan.sessions[0]?.rows.some((r) => r.tempo !== "") ? <AppText variant="caption" tone="muted">{t("strength.ready.tempo")}</AppText> : null}
        <AppText variant="caption" tone="muted">{t("strength.ready.pain")}</AppText>
        <Button disabled={busy || sessions.length === 0} label={t("strength.ready.submit")} onPress={() => void begin()} />
        {error ? <ErrorText>{t("strength.ready.saveError")}</ErrorText> : null}
      </Card>
      {placed ? <Preview plan={plan} sessions={sessions} skipped={placed.skipped} start={start} /> : null}
    </Screen>
  );
}

function planMeta(plan: ReadyPlan): string {
  const minutes = plan.sessions.map((s) => readySessionMinutes(s.rows));
  const [from, to] = [Math.min(...minutes), Math.max(...minutes)];
  return tp(from === to ? "strength.ready.metaSame" : "strength.ready.meta", plan.weeks, { from, to });
}

function Preview({ plan, sessions, skipped, start }: { plan: ReadyPlan; sessions: readonly ScheduledReadySession[]; skipped: readonly ReadySkip[]; start: string }) {
  return (
    <View style={{ gap: space.md }}>
      <AppText variant="title">{t("strength.ready.preview")}</AppText>
      <AppText variant="caption" tone="muted">{t("strength.ready.previewNote")}</AppText>
      {Array.from({ length: plan.weeks }, (_, i) => i + 1).map((week) => {
        const from = addDays(start, (week - 1) * 7);
        const label = t("strength.ready.weekSpan", { week: t("strength.ready.week", { n: week }), span: daySpan(from, addDays(from, 6)) });
        return (
          <Disclosure key={week} initiallyOpen={week === 1} label={label} hint={plan.easierWeeks.includes(week) ? t("strength.ready.easier") : undefined}>
            {sessions.filter((s) => s.week === week).map((s) => <PreviewSession key={s.label} session={s} />)}
            {skipped.filter((s) => s.week === week).map((s) => (
              <AppText key={s.label} tone="muted">{t(`strength.ready.skipped.${s.why}`, { label: s.label })}</AppText>
            ))}
          </Disclosure>
        );
      })}
    </View>
  );
}

function PreviewSession({ session }: { session: ScheduledReadySession }) {
  return (
    <Card>
      <AppText variant="label">
        {[t("strength.ready.session", { label: session.label }), dayLabel(session.date), t("strength.ready.minutes", { n: readySessionMinutes(session.rows) })].join(" · ")}
      </AppText>
      <AppText variant="caption" tone="muted">
        {[t(`strength.ready.reasons.${session.reason}`), session.lighter ? t("strength.ready.lighter") : ""].filter(Boolean).join(" ")}
      </AppText>
      {session.rows.map((r) => (
        <View key={r.catalogKey} style={{ gap: 2 }}>
          <AppText>{r.exercise}</AppText>
          {r.optional ? <Badge>{t("strength.athlete.optional")}</Badge> : null}
          <AppText variant="caption" tone="muted">{formatPrescription(r)}</AppText>
          {r.notes.length > 0 ? <AppText variant="caption" tone="muted">{noteText(r.notes)}</AppText> : null}
        </View>
      ))}
    </Card>
  );
}
