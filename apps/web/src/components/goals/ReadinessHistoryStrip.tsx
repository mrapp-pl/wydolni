"use client";

import { useState } from "react";
import { formatDayLabel } from "@wydolni/core/calendar";
import type { ReadinessHistoryDay, ReadinessVerdict } from "@wydolni/core/readiness";
import { t } from "@wydolni/ui-tokens/i18n";
import { Card } from "@/components/ui/Card";
import { SectionTitle } from "@/components/plan/ui";

const MARK: Record<ReadinessVerdict | "none", { label: string; className: string; glyph: string }> = {
  normal: { label: "dashboard.readiness.verdict.normal", className: "border-ok bg-ok-soft text-ink", glyph: "●" },
  easy: { label: "dashboard.readiness.verdict.easy", className: "border-rest bg-rest/20 text-ink", glyph: "◐" },
  rest: { label: "dashboard.readiness.verdict.rest", className: "border-rest bg-rest text-surface", glyph: "■" },
  none: { label: "goals.trends.readinessHistory.none", className: "border-dashed border-line text-muted", glyph: "–" },
} as const;

/** Verdict code of one history day; a missing wellness entry is "none". */
const kindOf = (d: ReadinessHistoryDay): ReadinessVerdict | "none" => (d.view.kind === "ready" ? d.view.verdict : "none");

/** The reasons of one day as text; empty for a day without data or without deviating signals. */
function reasonsOf(d: ReadinessHistoryDay): string[] {
  if (d.view.kind !== "ready") return [];
  return d.view.reasons.map((r) => t(`dashboard.readiness.reasons.${r.code}`, { value: r.values.value ?? "", baseline: r.values.baseline ?? "" }));
}

/**
 * Last two weeks of readiness verdicts, recomputed from logged data (nothing stored). Each day is a button (shape and
 * text, not colour alone); the selected day's reasons show below. Training guidance only.
 */
export function ReadinessHistoryStrip({ history }: { history: readonly ReadinessHistoryDay[] }) {
  const [selected, setSelected] = useState<string | null>(null);
  if (!history.some((d) => d.view.kind === "ready")) return null;
  const open = history.find((d) => d.day === selected) ?? null;
  const reasons = open ? reasonsOf(open) : [];
  return (
    <Card className="trends-print-keep flex flex-col gap-2" data-testid="readiness-history">
      <SectionTitle>{t("goals.trends.readinessHistory.title")}</SectionTitle>
      <ul className="flex flex-wrap gap-1.5" aria-label={t("goals.trends.readinessHistory.listLabel")}>
        {history.map((d) => {
          const kind = kindOf(d);
          const m = MARK[kind];
          const text = `${formatDayLabel(d.day)}: ${t(m.label as Parameters<typeof t>[0])}`;
          return (
            <li key={d.day}>
              <button
                type="button"
                aria-label={text}
                aria-pressed={selected === d.day}
                title={text}
                onClick={() => setSelected(selected === d.day ? null : d.day)}
                className={`flex h-11 w-11 items-center justify-center rounded-md border text-md ${m.className} ${selected === d.day ? "ring-2 ring-accent" : ""}`}
              >
                <span aria-hidden="true">{m.glyph}</span>
              </button>
            </li>
          );
        })}
      </ul>
      <p className="text-sm text-muted">{t("goals.trends.readinessHistory.legend")}</p>
      {open ? (
        <div className="text-md text-ink" aria-live="polite" data-testid="readiness-history-day">
          <p className="font-medium">{`${formatDayLabel(open.day)}: ${t(MARK[kindOf(open)].label as Parameters<typeof t>[0])}`}</p>
          {reasons.length > 0 ? (
            <ul className="list-disc pl-5">
              {reasons.map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ul>
          ) : (
            <p className="text-muted">{kindOf(open) === "none" ? t("goals.trends.readinessHistory.noData") : t("dashboard.readiness.noReasons")}</p>
          )}
        </div>
      ) : null}
      <p className="text-sm text-muted">{t("goals.trends.readinessHistory.note")}</p>
    </Card>
  );
}
