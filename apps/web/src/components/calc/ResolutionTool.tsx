"use client";

import Link from "next/link";
import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { todayLocal } from "@wydolni/core/calendar";
import { RESOLUTION_MAX_KM, resolutionPlan, type ResolutionGoal } from "@wydolni/core/resolution-plan";
import { RESOLUTION_GOAL_IDS, parseResolutionState, serializeResolutionState } from "@wydolni/core/resolution-url";
import type { MessageKey } from "@wydolni/ui-tokens/i18n";
import { createScopedT, createScopedTp, type ScopedMessages } from "@wydolni/ui-tokens/i18n/scoped-client";
import { shareImageFile } from "@/components/journal/shareImage";
import { Button } from "@/components/ui/Button";
import { useTransientState } from "@/components/ui/useTransientState";
import { ScrollRegion } from "@/components/ui/ScrollRegion";
import { resolutionImage } from "./resolutionImage";
import { CalcField, LiveAnnounce, SelectField, fieldClass, numberValue } from "./fields-base";
import { SectionTitle } from "@/components/ui/SectionTitle";

const monthLabel = (ym: string): string =>
  new Intl.DateTimeFormat("pl-PL", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${ym}-15T12:00:00Z`));
const shortMonth = (ym: string): string =>
  new Intl.DateTimeFormat("pl-PL", { month: "short", timeZone: "UTC" }).format(new Date(`${ym}-15T12:00:00Z`)).replace(".", "");
const km = (n: number): string => String(n).replace(".", ",");

/** „Postanowienie biegowe”: 3 pytania → oś miesiąc po miesiącu; stan w adresie (?km=&cel=&do=), bez konta i zapisu. */
/** `messages` = pickMessages(["plany.resolution"]) ze strony (serwer) — dzięki temu słownik nie trafia do paczki klienta. */
export function ResolutionTool({ messages }: { messages: ScopedMessages }) {
  const t = createScopedT(messages);
  const tp = createScopedTp(messages);
  const goalName = (g: ResolutionGoal): string => t(`plany.resolution.goals.${g}` as MessageKey);
  const params = useSearchParams();
  const today = todayLocal();
  const [initial] = useState(() => parseResolutionState(params, today));
  const [weeklyKm, setWeeklyKm] = useState(String(initial.weeklyKm).replace(".", ","));
  const [goal, setGoal] = useState<ResolutionGoal>(initial.goal);
  const [deadline, setDeadline] = useState(initial.deadline);
  const [message, setMessage] = useTransientState("");

  const kmN = weeklyKm.trim() === "0" ? 0 : numberValue(weeklyKm, 0, RESOLUTION_MAX_KM);
  const result = kmN === null ? null : resolutionPlan({ weeklyKm: kmN, goal, today, deadline });

  const syncUrl = () => {
    if (kmN !== null) window.history.replaceState(null, "", `${window.location.pathname}${serializeResolutionState({ weeklyKm: kmN, goal, deadline })}`);
  };
  const share = async () => {
    syncUrl();
    try {
      await navigator.clipboard.writeText(window.location.href);
      setMessage(t("plany.resolution.copied"));
    } catch {
      setMessage(t("plany.resolution.copyFailed"));
    }
  };

  const shareCard = async (download: boolean) => {
    if (!result?.ok) return;
    setMessage("");
    try {
      const blob = await resolutionImage(result.stages, {
        title: t("plany.resolution.card.title"),
        goalLine: t("plany.resolution.card.goalLine", { goal: goalName(goal) }),
        summary: t("plany.resolution.card.summary", { weeks: tp("plany.resolution.weeks", result.weeksAvailable), km: km(result.reachedKm) }),
        barsLabel: t("plany.resolution.card.barsLabel"),
        footer: t("plany.resolution.card.footer"),
        monthLabels: result.stages.map((s) => shortMonth(s.month)),
      });
      const outcome = await shareImageFile(blob, `wydolni-postanowienie-${goal}.png`, t("plany.resolution.card.title"), download);
      if (outcome === "cancelled") return;
      setMessage(t(outcome === "failed" ? "plany.resolution.card.failed" : "plany.resolution.card.shared"));
    } catch {
      setMessage(t("plany.resolution.card.failed"));
    }
  };

  return (
    <div className="flex flex-col gap-6" onBlur={syncUrl}>
      <form aria-label={t("plany.resolution.formLabel")} className="flex max-w-md flex-col gap-4" onSubmit={(e) => e.preventDefault()} noValidate>
        <CalcField
          label={t("plany.resolution.weeklyKm")}
          value={weeklyKm}
          onChange={setWeeklyKm}
          hint={t("plany.resolution.weeklyKmHint")}
          error={t("plany.resolution.weeklyKmError")}
          valid={kmN !== null}
          inputMode="decimal"
        />
        <SelectField
          label={t("plany.resolution.goal")}
          value={goal}
          options={RESOLUTION_GOAL_IDS.map((g) => ({ value: g, label: goalName(g) }))}
          onChange={setGoal}
        />
        <div className="flex flex-col gap-1">
          <label htmlFor="resolution-deadline" className="text-sm font-medium text-ink">{t("plany.resolution.deadline")}</label>
          <input
            id="resolution-deadline"
            type="date"
            value={deadline}
            min={today}
            onChange={(e) => setDeadline(e.target.value)}
            aria-describedby="resolution-deadline-hint"
            className={fieldClass}
          />
          <p id="resolution-deadline-hint" className="text-sm text-muted">{t("plany.resolution.deadlineHint")}</p>
        </div>
      </form>

      <div className="flex flex-col gap-4">
        {result && !result.ok ? <p role="alert" className="text-md text-bad">{t(`plany.resolution.issues.${result.issue}` as MessageKey)}</p> : null}
        {result?.ok ? (
          <>
            <SectionTitle size="lg">{t("plany.resolution.resultTitle")}</SectionTitle>
            <p aria-hidden="true" className="max-w-prose text-md text-ink">
              {t(result.tooAmbitious ? "plany.resolution.summaryTight" : "plany.resolution.summaryOk", { weeks: tp("plany.resolution.weeks", result.weeksAvailable), km: km(result.reachedKm) })}
            </p>
            <LiveAnnounce>{t(result.tooAmbitious ? "plany.resolution.summaryTight" : "plany.resolution.summaryOk", { weeks: tp("plany.resolution.weeks", result.weeksAvailable), km: km(result.reachedKm) })}</LiveAnnounce>
            {result.fromBeginner ? <p className="max-w-prose text-sm text-muted">{t("plany.resolution.beginner")}</p> : null}
            {result.tooAmbitious ? (
              <p className="max-w-prose text-md text-ink">
                {result.nearestGoal ? t("plany.resolution.nearest", { goal: goalName(result.nearestGoal) }) : t("plany.resolution.nearestNone")}
              </p>
            ) : null}
            <ScrollRegion label={t("plany.resolution.tableCaption")}>
              <table className="w-full text-md">
                <caption className="sr-only">{t("plany.resolution.tableCaption")}</caption>
                <thead>
                  <tr className="text-left text-sm text-muted">
                    <th scope="col" className="py-2 pr-4 font-medium">{t("plany.resolution.colMonth")}</th>
                    <th scope="col" className="py-2 pr-4 font-medium">{t("plany.resolution.colWeeks")}</th>
                    <th scope="col" className="py-2 font-medium">{t("plany.resolution.colKm")}</th>
                  </tr>
                </thead>
                <tbody>
                  {result.stages.map((s) => (
                    <tr key={s.month} className="border-t border-line">
                      <th scope="row" className="py-2 pr-4 text-left font-medium capitalize text-ink">{monthLabel(s.month)}</th>
                      <td className="py-2 pr-4 font-numeric text-ink">{s.weeks}</td>
                      <td className="py-2 font-numeric text-ink">
                        {s.fromKm === s.toKm ? t("plany.resolution.rowKmSame", { km: km(s.toKm) }) : t("plany.resolution.rowKm", { from: km(s.fromKm), to: km(s.toKm) })}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </ScrollRegion>
            <p className="max-w-prose text-sm text-muted">{t("plany.resolution.note")}</p>
          </>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" variant="secondary" onClick={share}>{t("plany.resolution.copy")}</Button>
        {result?.ok ? (
          <>
            <Button type="button" onClick={() => void shareCard(false)}>{t("plany.resolution.card.share")}</Button>
            <Button type="button" variant="secondary" onClick={() => void shareCard(true)}>{t("plany.resolution.card.download")}</Button>
          </>
        ) : null}
        <span role="status" className="text-sm text-muted">{message}</span>
      </div>
      {result?.ok ? <p className="max-w-prose text-sm text-muted">{t("plany.resolution.card.hint")}</p> : null}
      <nav aria-label={t("plany.resolution.nextTitle")} className="flex flex-col gap-1">
        <SectionTitle size="lg">{t("plany.resolution.nextTitle")}</SectionTitle>
        <ul className="list-none p-0 text-md">
          <li><Link href="/plan-na-cel" className="inline-flex min-h-11 items-center underline">{t("plany.resolution.goalPlan")}</Link></li>
          <li><Link href="/kalkulatory/cel-roczny" className="inline-flex min-h-11 items-center underline">{t("plany.resolution.annualGoal")}</Link></li>
        </ul>
      </nav>
    </div>
  );
}
