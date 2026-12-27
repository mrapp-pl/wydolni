"use client";

import { SectionTitle } from "@/components/ui/SectionTitle";
import { useEffect, useState } from "react";
import { planSummary, planSummaryText, type PlanSummary } from "@wydolni/core/plan-summary";
import { t } from "@wydolni/ui-tokens/i18n";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { useTransientState } from "@/components/ui/useTransientState";
import { repos } from "./data";
import { formatDecimalTrim } from "@wydolni/core/calculators";

const km = (n: number) => formatDecimalTrim(n, 2);

/** Sama karta (bez danych): liczby planu + tekst do skopiowania. */
export function PlanSummaryView({ summary }: { summary: PlanSummary }) {
  const [state, setState] = useTransientState<"idle" | "copied" | "failed">("idle");
  const text = planSummaryText(summary);
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setState("copied");
    } catch {
      setState("failed");
    }
  }
  return (
    <Card>
      <SectionTitle>{t("plan.summary.title")}</SectionTitle>
      <p className="mt-1 text-sm text-ink">
        {t("plan.summary.stats", { runs: summary.runs, km: km(summary.totalKm), longest: km(summary.longestKm), weeks: summary.weekStreak })}
      </p>
      <p className="text-sm text-muted">{t("plan.summary.done", { done: summary.plannedDone, total: summary.plannedTotal })}</p>
      <p className="mt-2 text-sm text-muted">{text}</p>
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <Button type="button" variant="secondary" size="sm" onClick={() => void copy()}>
          {t("plan.summary.copy")}
        </Button>
        <span role="status" className="text-sm text-muted">
          {state === "copied" ? t("plan.summary.copied") : state === "failed" ? t("plan.summary.copyFailed") : ""}
        </span>
      </div>
    </Card>
  );
}

const LAST_DAY = "9999-12-31";

/** Karta po zakończeniu planu (ostatni dzień planu już minął) i tylko gdy był choć jeden bieg. */
export function PlanSummaryCard({ today }: { today: string }) {
  const [summary, setSummary] = useState<PlanSummary | null>(null);
  useEffect(() => {
    let alive = true;
    void (async () => {
      // A plan that still runs has no summary yet: that is known from the days ahead, without reading its whole history.
      if ((await repos().plan.listRange(today, LAST_DAY)).some((d) => d.status !== "skipped")) return;
      const days = await repos().plan.all();
      const dates = days.filter((d) => d.status !== "skipped").map((d) => d.day).sort();
      if (dates.length === 0) return;
      const executed = await repos().plan.executed(dates[0]!, dates.at(-1)!);
      const s = planSummary(days.map((d) => ({ date: d.day, status: d.status })), executed.map((e) => ({ date: e.date, distanceKm: e.distanceKm })), today);
      if (alive && s && s.runs > 0) setSummary(s);
    })().catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [today]);
  return summary ? <PlanSummaryView summary={summary} /> : null;
}
