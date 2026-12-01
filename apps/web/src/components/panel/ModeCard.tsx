"use client";

import { useState } from "react";
import type { UserType } from "@wydolni/data/profile";
import { t } from "@wydolni/ui-tokens/i18n";
import { SectionTitle } from "@/components/plan/ui";
import { Card } from "@/components/ui/Card";
import { Icon, type IconName } from "@/components/ui/Icon";
import { saveUserType, useUserType } from "@/lib/user-type";

const MODES: { type: UserType; icon: IconName; label: "dashboard.mode.runner" | "dashboard.mode.lifestyle" | "dashboard.mode.both"; hint: "dashboard.mode.runnerHint" | "dashboard.mode.lifestyleHint" | "dashboard.mode.bothHint" }[] = [
  { type: "runner", icon: "run", label: "dashboard.mode.runner", hint: "dashboard.mode.runnerHint" },
  { type: "lifestyle", icon: "nutrition", label: "dashboard.mode.lifestyle", hint: "dashboard.mode.lifestyleHint" },
  { type: "both", icon: "dashboard", label: "dashboard.mode.both", hint: "dashboard.mode.bothHint" },
];

/**
 * Tryb aplikacji: od niego zależy pulpit i menu (plan, starty i buty tylko dla biegających). Zapis od razu
 * po kliknięciu — to przełącznik widoku, nie formularz. Zaznaczenie widać obrysem i znakiem, nie samym kolorem.
 */
export function ModeCard() {
  const current = useUserType();
  const [saved, setSaved] = useState(false);
  return (
    <Card className="flex flex-col gap-3">
      <SectionTitle>{t("dashboard.mode.title")}</SectionTitle>
      <p className="-mt-2 text-sm text-muted">{t("dashboard.mode.lead")}</p>
      <div role="radiogroup" aria-label={t("dashboard.mode.title")} className="grid gap-2 sm:grid-cols-3">
        {MODES.map((mode) => {
          const active = mode.type === current;
          return (
            <button
              key={mode.type}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={async () => {
                await saveUserType(mode.type);
                setSaved(true);
              }}
              className={[
                "flex items-start gap-3 rounded-control border p-3 text-left transition-colors",
                active ? "border-ink bg-lane" : "border-line hover:border-muted",
              ].join(" ")}
            >
              <Icon name={mode.icon} size={20} className={active ? "mt-0.5 shrink-0 text-ink" : "mt-0.5 shrink-0 text-muted"} />
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="text-sm font-semibold text-ink">{t(mode.label)}</span>
                <span className="text-xs text-muted">{t(mode.hint)}</span>
              </span>
              {active ? <Icon name="check" size={18} className="shrink-0 text-ink" /> : null}
            </button>
          );
        })}
      </div>
      <p className="min-h-4 text-xs text-muted" aria-live="polite">
        {saved ? t("dashboard.mode.saved") : ""}
      </p>
    </Card>
  );
}
