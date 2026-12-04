"use client";

import { useSearchParams } from "next/navigation";
import { useRef, useState } from "react";
import { addDays, nextMonday, todayLocal } from "@wydolni/core/calendar";
import { parseGoalPrefill } from "@wydolni/core/goal-prefill";
import { goalToIcs, GOAL_ICS_MIN_WEEKS, parseBaseKm, parseGoalDistanceParam, type GoalIcsIssue } from "@wydolni/core/goal-ics";
import { startCountdown } from "@wydolni/core/start-countdown";
import { t, tp, type MessageKey } from "@wydolni/ui-tokens/i18n";
import { Button, ButtonLink } from "@/components/ui/Button";
import { StickyAction } from "@/components/ui/StickyAction";
import { Card } from "@/components/ui/Card";
import { Field } from "@/components/ui/Field";
import { fieldClass } from "./fields";

const DISTANCES = [
  { value: "5", km: 5, label: "plany.goal.distance5" },
  { value: "10", km: 10, label: "plany.goal.distance10" },
  { value: "21.0975", km: 21.0975, label: "plany.goal.distanceHm" },
  { value: "42.195", km: 42.195, label: "plany.goal.distanceMarathon" },
] as const;


interface Ready {
  weeks: number;
  events: number;
}

/** „Plan na cel”: formularz → plik .ics z generatora, wszystko w przeglądarce (bez zapisu i bez konta). */
export function GoalPlanTool() {
  // Data i dystans mogą przyjść z karty startu (?data=…&dystans=…); zła wartość z adresu jest pomijana.
  const params = useSearchParams();
  const [prefill] = useState(() => parseGoalPrefill({ data: params?.get("data") ?? null, dystans: params?.get("dystans") ?? null }, todayLocal()));
  const [distance, setDistance] = useState<string>(prefill.distance ?? parseGoalDistanceParam(params?.get("dystans") ?? params?.get("cel")) ?? "10");
  const [date, setDate] = useState(() => prefill.date ?? addDays(nextMonday(todayLocal()), 7 * 12 + 6));
  const [level, setLevel] = useState<"A" | "B">("A");
  const [baseKm, setBaseKm] = useState("");
  const [days, setDays] = useState<4 | 5 | 6>(4);
  const [time, setTime] = useState("");
  const [consent, setConsent] = useState(false);
  const [issue, setIssue] = useState<GoalIcsIssue | "consent" | null>(null);
  const [ready, setReady] = useState<Ready | null>(null);
  const [beginner, setBeginner] = useState(false);
  const [baseError, setBaseError] = useState<string | undefined>();
  const baseRef = useRef<HTMLInputElement>(null);

  const countdown = startCountdown(todayLocal(), date);
  const countdownText = (() => {
    if (!countdown) return null;
    if (countdown.status === "today") return t("plany.goal.countdown.today");
    if (countdown.status === "past") return t("plany.goal.countdown.past");
    const parts = [];
    if (countdown.weeks > 0) parts.push(tp("plany.goal.countdown.weeks", countdown.weeks));
    if (countdown.days > 0) parts.push(tp("plany.goal.countdown.days", countdown.days));
    return t("plany.goal.countdown.future", { text: parts.join(" i "), total: tp("plany.goal.countdown.days", countdown.totalDays) });
  })();

  const failBase = (message: string) => {
    setBaseError(message);
    baseRef.current?.focus();
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setReady(null);
    setBeginner(false);
    setBaseError(undefined);
    setIssue(null);
    const base = parseBaseKm(baseKm);
    if (base.kind === "empty") return failBase(t("plany.goal.baseKmEmpty"));
    if (base.kind === "invalid") return failBase(t("plany.goal.issues.base_km"));
    // 0 km = dopiero zaczynam: zamiast blokady (i zaznaczania zgody wbrew prawdzie) — plan od zera.
    if (base.kind === "beginner") return setBeginner(true);
    if (!consent) return setIssue("consent");
    const picked = DISTANCES.find((d) => d.value === distance) ?? DISTANCES[1];
    const result = goalToIcs(
      { distanceKm: picked.km, raceDate: date, today: todayLocal(), level, baseWeeklyKm: base.km, daysPerWeek: days, raceName: t(picked.label), trainingTime: time },
      new Date(),
    );
    if (!result.ok) return result.issue === "base_km" ? failBase(t("plany.goal.issues.base_km")) : setIssue(result.issue);
    setIssue(null);
    const blob = new Blob([result.ics], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = t("plany.goal.fileName");
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setReady({ weeks: result.block.weeks.length, events: result.eventCount });
  };

  return (
    <form onSubmit={submit} aria-label={t("plany.goal.formLabel")} className="flex flex-col gap-5" noValidate>
      <div className="flex max-w-xs flex-col gap-1">
        <label htmlFor="goal-distance" className="text-sm font-medium text-ink">{t("plany.goal.distance")}</label>
        <select id="goal-distance" value={distance} onChange={(e) => setDistance(e.target.value)} className={fieldClass}>
          {DISTANCES.map((d) => <option key={d.value} value={d.value}>{t(d.label)}</option>)}
        </select>
      </div>
      <div className="flex max-w-xs flex-col gap-1">
        <label htmlFor="goal-date" className="text-sm font-medium text-ink">{t("plany.goal.raceDate")}</label>
        <input id="goal-date" type="date" value={date} min={addDays(todayLocal(), GOAL_ICS_MIN_WEEKS * 7)} onChange={(e) => setDate(e.target.value)} aria-describedby="goal-date-hint goal-date-countdown" className={fieldClass} />
        <p id="goal-date-hint" className="text-sm text-muted">{t("plany.goal.raceDateHint")}</p>
        <p id="goal-date-countdown" className="text-sm text-ink">{countdownText ? `${countdownText} ${t("plany.goal.countdown.note")}` : null}</p>
      </div>
      <div className="flex max-w-md flex-col gap-1">
        <label htmlFor="goal-level" className="text-sm font-medium text-ink">{t("plany.goal.level")}</label>
        <select id="goal-level" value={level} onChange={(e) => setLevel(e.target.value === "B" ? "B" : "A")} className={fieldClass}>
          <option value="A">{t("plany.goal.levelA")}</option>
          <option value="B">{t("plany.goal.levelB")}</option>
        </select>
      </div>
      <Field
        ref={baseRef}
        label={t("plany.goal.baseKm")}
        hint={t("plany.goal.baseKmHint")}
        error={baseError}
        numeric
        inputMode="decimal"
        value={baseKm}
        onChange={(e) => setBaseKm(e.target.value)}
        className="max-w-xs"
      />
      <div className="flex max-w-xs flex-col gap-1">
        <label htmlFor="goal-days" className="text-sm font-medium text-ink">{t("plany.goal.days")}</label>
        <select id="goal-days" aria-describedby="goal-days-hint" value={days} onChange={(e) => setDays(Number(e.target.value) === 6 ? 6 : Number(e.target.value) === 5 ? 5 : 4)} className={fieldClass}>
          {[4, 5, 6].map((n) => <option key={n} value={n}>{n}</option>)}
        </select>
        <p id="goal-days-hint" className="text-sm text-muted">{t("plany.goal.daysHint")}</p>
      </div>
      <div className="flex max-w-xs flex-col gap-1">
        <label htmlFor="goal-time" className="text-sm font-medium text-ink">{t("plany.goal.timeLabel")}</label>
        <input id="goal-time" type="time" aria-describedby="goal-time-hint" value={time} onChange={(e) => setTime(e.target.value)} className={fieldClass} />
        <p id="goal-time-hint" className="text-sm text-muted">{t("plany.goal.timeHint")}</p>
      </div>
      <div className="flex max-w-prose flex-col gap-1">
        <label className="flex min-h-10 pointer-coarse:min-h-11 items-start gap-3 text-md text-ink">
          <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} aria-describedby="goal-consent-hint" className="mt-1 size-5 shrink-0" />
          <span>{t("plany.goal.consent")}</span>
        </label>
        <p id="goal-consent-hint" className="text-sm text-muted">{t("plany.goal.consentHint")}</p>
      </div>

      <StickyAction>
        <Button type="submit" className="w-full wide:w-auto">{t("plany.goal.submit")}</Button>
      </StickyAction>

      <div role="status" aria-live="polite" className="flex flex-col gap-2">
        {issue ? (
          <p role="alert" className="text-md text-bad">{issue === "consent" ? t("plany.goal.needConsent") : t(`plany.goal.issues.${issue}` as MessageKey)}</p>
        ) : null}
        {beginner ? (
          <Card as="div" className="flex max-w-prose flex-col gap-2">
            <p className="text-md font-semibold text-ink">{t("plany.goal.beginner.title")}</p>
            <p className="text-md text-muted">{t("plany.goal.beginner.lead")}</p>
            <div><ButtonLink href="/plany/od-zera-do-5-km">{t("plany.goal.beginner.cta")}</ButtonLink></div>
          </Card>
        ) : null}
        {ready ? (
          <>
            <p className="text-md font-semibold text-ink">{tp("plany.goal.summary", ready.weeks, { events: ready.events })}</p>
            <p className="max-w-prose text-sm text-muted">{t("plany.goal.summaryNote")}</p>
            <div><ButtonLink href="/app/plan" variant="secondary">{t("plany.goal.appLink")}</ButtonLink></div>
          </>
        ) : null}
      </div>
    </form>
  );
}
