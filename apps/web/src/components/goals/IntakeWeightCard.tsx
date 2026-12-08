"use client";

import type { IntakeWeightLine } from "@wydolni/core/intake-weight";
import { t } from "@wydolni/ui-tokens/i18n";
import { fmt, fmtSigned } from "@/components/nutrition/format";
import { SectionTitle } from "@/components/plan/ui";
import { Card } from "@/components/ui/Card";

const TREND = { up: "trendUp", flat: "trendFlat", down: "trendDown" } as const;

/** Jedno zdanie „dlaczego waga stoi”: wszystkie liczby i progi z `intakeVsWeight` (core), tu tylko tekst. Nie zmienia celu. */
export function IntakeWeightCard({ line }: { line: IntakeWeightLine }) {
  const gap = fmt(Math.abs(line.gapKcal), 0);
  return (
    <Card className="flex flex-col gap-1" data-testid="intake-weight">
      <SectionTitle>{t("goals.trends.intakeWeight.title")}</SectionTitle>
      <p className="text-md text-ink">
        {t(`goals.trends.intakeWeight.${line.intake}`, { gap })} {t(`goals.trends.intakeWeight.${TREND[line.trend]}`)}{" "}
        {t(line.consistent ? "goals.trends.intakeWeight.consistent" : "goals.trends.intakeWeight.mixed")}
      </p>
      {line.partialLogging ? (
        <p className="text-sm text-muted">{t("goals.trends.intakeWeight.partial", { logged: line.loggedDays, window: line.windowDays })}</p>
      ) : null}
      <details>
        <summary className="flex min-h-11 cursor-pointer items-center text-sm text-muted">{t("goals.trends.intakeWeight.details")}</summary>
        <p className="font-numeric text-sm text-muted">
          {t("goals.trends.intakeWeight.numbers", {
            avg: fmt(line.avgIntakeKcal, 0),
            logged: line.loggedDays,
            window: line.windowDays,
            tdee: fmt(line.tdeeKcal, 0),
            trend: fmtSigned(line.trendKgPerWeek, 2),
            weighIns: line.weighIns,
          })}
        </p>
      </details>
      <p className="text-sm text-muted">{t("goals.trends.intakeWeight.note")}</p>
    </Card>
  );
}
