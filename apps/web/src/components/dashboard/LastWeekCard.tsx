"use client";

import { useState } from "react";
import { formatKm } from "@wydolni/core/plan-week";
import { weekShareCard } from "@wydolni/core/week-share";
import { t, tp } from "@wydolni/ui-tokens/i18n";
import { fmt } from "@/components/nutrition/format";
import { dayMonth } from "@/components/plan/format";
import { SectionTitle } from "@/components/plan/ui";
import { shareImageFile } from "@/components/journal/shareImage";
import { weekImage } from "@/components/journal/weekImage";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Icon } from "@/components/ui/Icon";
import type { LastWeekView } from "./model";
import { ComplianceDots } from "./WeekCard";

const signed = (n: number, digits = 1) => (n > 0 ? `+${fmt(n, digits)}` : n < 0 ? `−${fmt(Math.abs(n), digits)}` : fmt(0, digits));

/**
 * „Ostatni tydzień” (pon.–śr.): liczby poprzedniego tygodnia na tle planu i tygodnia wcześniej, seria tygodni,
 * regeneracja na tle norm osobistych (tylko po zgodzie) i jedna wskazówka z prostych reguł — bez AI.
 */
export function LastWeekCard({ view, showHint = true }: { view: LastWeekView; /** off when today's readiness speaks (core `todayAdvice`) */ showHint?: boolean }) {
  const { recap, streak, recovery, weightChangeKg } = view;
  const [status, setStatus] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const card = weekShareCard(recap, streak);

  async function share(download: boolean) {
    if (!card) return;
    setStatus(null);
    const blob = await weekImage(card, {
      title: t("dashboard.lastWeek.imageTitle"),
      heading: dayMonth(card.weekStart),
      kmLabel: t("dashboard.lastWeek.imageKm"),
      stats: [
        { value: tp("dashboard.lastWeek.imageSessions", card.sessions), label: "" },
        ...(card.longestKm ? [{ value: t("dashboard.lastWeek.imageLongest", { km: card.longestKm }), label: "" }] : []),
        ...(card.streakWeeks ? [{ value: tp("dashboard.lastWeek.imageStreak", card.streakWeeks), label: "" }] : []),
      ],
      footer: t("dashboard.lastWeek.imageFooter"),
    });
    const outcome = await shareImageFile(blob, `wydolni-tydzien-${card.weekStart}.png`, t("dashboard.lastWeek.imageTitle"), download);
    if (outcome === "cancelled") return;
    if (outcome === "failed") setStatus({ tone: "error", text: t("dashboard.lastWeek.shareFailed") });
    else setStatus({ tone: "ok", text: t("dashboard.lastWeek.shared") });
  }
  const delta = recap.previousKm !== null && recap.previousKm > 0 ? recap.doneKm - recap.previousKm : null;
  const rhrUp = recovery?.rhr != null && recovery.rhrBaseline != null && recovery.rhr >= recovery.rhrBaseline + 5;
  const hint =
    recap.compliancePct !== null && recap.compliancePct < 50
      ? t("dashboard.lastWeek.hint.low")
      : rhrUp
        ? t("dashboard.lastWeek.hint.rhrUp")
        : recap.compliancePct !== null && recap.compliancePct >= 80
          ? t("dashboard.lastWeek.hint.good")
          : null;

  const recoveryParts = recovery
    ? [
        recovery.rhr !== null
          ? recovery.rhrBaseline !== null
            ? t("dashboard.lastWeek.rhr", { value: recovery.rhr, base: recovery.rhrBaseline })
            : t("dashboard.lastWeek.rhrNoBase", { value: recovery.rhr })
          : null,
        recovery.hrv !== null
          ? recovery.hrvBaseline !== null
            ? t("dashboard.lastWeek.hrv", { value: recovery.hrv, base: recovery.hrvBaseline })
            : t("dashboard.lastWeek.hrvNoBase", { value: recovery.hrv })
          : null,
        recovery.sleepH !== null ? t("dashboard.lastWeek.sleep", { value: fmt(recovery.sleepH) }) : null,
        weightChangeKg !== null ? t("dashboard.lastWeek.weight", { delta: signed(weightChangeKg) }) : null,
        recovery.basedOnDays !== null ? t("dashboard.lastWeek.recoveryBasis", { days: recovery.basedOnDays }) : null,
      ].filter((x): x is string => x !== null)
    : [];

  return (
    <Card className="flex flex-col gap-3">
      <SectionTitle
        action={
          <ButtonLink href="/app/plan" variant="ghost" size="sm">
            {t("dashboard.lastWeek.planLink")}
          </ButtonLink>
        }
      >
        {t("dashboard.lastWeek.title")}
      </SectionTitle>
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <p className="font-numeric text-xl font-bold text-ink">
          {recap.plannedKm > 0
            ? t("dashboard.lastWeek.kmOfPlan", { done: formatKm(recap.doneKm), planned: formatKm(recap.plannedKm) })
            : t("dashboard.lastWeek.km", { done: formatKm(recap.doneKm) })}
        </p>
        {delta !== null ? <p className="text-sm text-muted">{t("dashboard.lastWeek.vsPrevious", { delta: signed(delta) })}</p> : null}
      </div>
      <div className="max-w-sm">
        <ComplianceDots statuses={recap.statuses} labels />
      </div>
      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">
        <li>
          {recap.plannedSessions > 0
            ? tp("dashboard.lastWeek.sessions", recap.plannedSessions, { done: recap.doneSessions })
            : tp("dashboard.lastWeek.sessionsNoPlan", recap.doneSessions)}
        </li>
        {recap.compliancePct !== null ? <li>{t("dashboard.lastWeek.compliance", { pct: recap.compliancePct })}</li> : null}
        {recap.longestKm > 0 ? <li>{t("dashboard.lastWeek.longest", { km: formatKm(recap.longestKm) })}</li> : null}
        {streak > 1 ? <li>{tp("dashboard.lastWeek.streak", streak)}</li> : null}
      </ul>
      {recoveryParts.length > 0 ? (
        <p className="text-sm text-muted">
          <span className="font-medium text-ink">{t("dashboard.lastWeek.recoveryTitle")}: </span>
          {recoveryParts.join(" · ")}
        </p>
      ) : null}
      {card ? (
        // Below-the-fold look-back: sharing is one tap away, not an accent button competing with today's session.
        <details className="text-sm text-ink">
          <summary className="min-h-11 cursor-pointer py-3 font-medium">{t("dashboard.lastWeek.shareOpen")}</summary>
          <div className="flex flex-col gap-2">
            <p className="max-w-prose text-sm text-muted">{t("dashboard.lastWeek.shareHint")}</p>
            <div className="flex flex-wrap items-center gap-3">
              <Button size="sm" variant="secondary" onClick={() => void share(false)}>{t("dashboard.lastWeek.share")}</Button>
              <Button size="sm" variant="secondary" onClick={() => void share(true)}>{t("dashboard.lastWeek.download")}</Button>
              {status ? (
                <p className={["text-sm", status.tone === "ok" ? "text-ok" : "text-bad"].join(" ")} role={status.tone === "ok" ? "status" : "alert"}>
                  {status.text}
                </p>
              ) : null}
            </div>
          </div>
        </details>
      ) : null}
      {hint && showHint ? (
        <p className="flex items-start gap-2 text-sm text-ink">
          <Icon name="info" size={18} className="mt-0.5 shrink-0 text-muted" />
          {hint}
        </p>
      ) : null}
    </Card>
  );
}
