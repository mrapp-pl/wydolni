"use client";

import Link from "next/link";
import { t } from "@wydolni/ui-tokens/i18n";
import { blockLink } from "@/components/plan/GeneratorPanel";
import { SectionTitle } from "@/components/plan/ui";
import { CoachPlansLine } from "@/components/plan/CoachPlansLine";
import { RUN_WALK_HASH } from "@/components/plan/RunWalkPanel";
import { Card } from "@/components/ui/Card";
import { Icon, type IconName } from "@/components/ui/Icon";

const CHOICES: readonly { href: string; icon: IconName; label: "zero" | "comeback" | "race" }[] = [
  { href: `/app/plan${RUN_WALK_HASH.zero}`, icon: "run", label: "zero" },
  { href: `/app/plan${RUN_WALK_HASH.comeback}`, icon: "plan", label: "comeback" },
  { href: blockLink(), icon: "races", label: "race" },
];

/** Pulpit bez planu na najbliższe 4 tygodnie: trzy drogi do pierwszego planu (marszobieg, powrót, blok pod start). */
export function FirstPlanCard() {
  return (
    <Card className="flex flex-col gap-3">
      <SectionTitle>{t("dashboard.firstPlan.title")}</SectionTitle>
      <CoachPlansLine />
      <p className="max-w-prose text-md text-muted">{t("dashboard.firstPlan.lead")}</p>
      <ul className="grid gap-2 sm:grid-cols-3">
        {CHOICES.map((c) => (
          <li key={c.label}>
            <Link
              href={c.href}
              className="flex h-full min-h-11 items-start gap-3 rounded-control border border-line px-3 py-3 hover:border-accent focus-visible:border-accent"
            >
              <Icon name={c.icon} size={20} className="mt-0.5 shrink-0 text-accent" />
              <span className="flex flex-col">
                <span className="text-md font-semibold text-ink">{t(`dashboard.firstPlan.${c.label}`)}</span>
                <span className="text-sm text-muted">{t(`dashboard.firstPlan.${c.label}Hint`)}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  );
}
