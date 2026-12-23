"use client";

import type { LevelPlan, LevelWeek } from "@wydolni/core/level-plan";
import { formatKm } from "@wydolni/core/plan-week";
import { t, tp, type MessageKey } from "@wydolni/ui-tokens/i18n";
import { Notice } from "@/components/ui/Notice";
import { dayMonth, shortDate, weekdayShort } from "./format";
import { Badge } from "./ui";

const phaseKey = (w: LevelWeek, last: boolean) => (last ? "race" : w.kind === "taper" || w.kind === "recovery" ? "light" : w.phase);
const TONE = { B: "neutral", "B+": "neutral", S: "accent", light: "ok", race: "ink" } as const;

/** Weeks of a level-based plan before saving: km, long run, the key session, and why this volume. */
export function LevelPlanPreview({ plan }: { plan: LevelPlan }) {
  const { reason, notes, weeks } = plan;
  return (
    <div className="flex flex-col gap-3">
      <h3 className="text-md font-semibold text-ink">
        {t("plan.generator.preview")}: {tp("plan.generator.weeks", weeks.length)} · {t("plan.generator.starts", { date: dayMonth(plan.start) })}
      </h3>
      <div className="flex max-w-prose flex-col gap-1">
        <h4 className="text-sm font-semibold text-ink">{t("plan.generator.whyTitle")}</h4>
        <p className="text-md text-ink">{t(`plan.generator.why.${reason.code}` as MessageKey, reason)}</p>
      </div>
      {notes.length > 0 ? (
        <Notice tone="warn">
          {notes.map((n) => (
            <p key={n.code}>{t(`plan.generator.notes.${n.code}` as MessageKey, n)}</p>
          ))}
        </Notice>
      ) : null}
      <ol aria-label={t("plan.generator.weeksList")} className="flex flex-col divide-y divide-line rounded-control border border-line">
        {weeks.map((w, i) => {
          const phase = phaseKey(w, i === weeks.length - 1) as keyof typeof TONE;
          return (
            <li key={w.index} className="grid grid-cols-[1fr_auto] items-baseline gap-x-2 gap-y-1 px-3 py-2 sm:grid-cols-[13rem_9.5rem_1fr]">
              <span className="flex flex-wrap items-center gap-1.5 text-sm text-muted">
                <span className="tabular-nums">
                  {w.index}. {shortDate(w.monday)}
                </span>
                <Badge size="xs" tone={TONE[phase]}>{t(`plan.generator.phases.${phase}` as MessageKey)}</Badge>
              </span>
              <span className="text-right text-sm text-muted sm:text-left">
                <span className="font-numeric text-md font-semibold text-ink">{formatKm(w.volumeKm)} km</span>
                {w.longKm > 0 ? ` · ${t("plan.generator.long", { km: formatKm(w.longKm) })}` : null}
              </span>
              {w.key ? (
                <span className="col-span-2 text-md text-ink sm:col-span-1">
                  <span className="text-muted">{weekdayShort(w.key.date)}</span> {w.key.title}
                  {w.key.pace ? <span className="text-muted"> {t("plan.generator.pace", { pace: w.key.pace })}</span> : null}
                  {w.otherRaces.map((r) => (
                    <span key={r.date}>
                      {" · "}
                      <span className="text-muted">{weekdayShort(r.date)}</span> {r.title}
                    </span>
                  ))}
                </span>
              ) : null}
              {w.lessForRaces ? <span className="col-span-2 text-sm text-muted sm:col-span-1 sm:col-start-3">{t("plan.generator.lessForRaces")}</span> : null}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
