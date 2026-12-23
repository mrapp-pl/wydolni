"use client";

import Link from "next/link";
import { isModuleOn } from "@wydolni/core/app-modules";
import { strengthCalendarDays } from "@wydolni/data/strength-calendar";
import { t } from "@wydolni/ui-tokens/i18n";
import { useLocalData } from "@/components/plan/data";
import { getStore } from "@/lib/data";
import { useModules } from "@/lib/modules";

/** Calendar day sheet: a big link to each strength session planned for that day (opens the athlete screen on it). */
export function StrengthDayLinks({ day }: { day: string }) {
  const on = isModuleOn(useModules(), "strength");
  const { data } = useLocalData(() => strengthCalendarDays(getStore(), day, day), day);
  if (!on || !data || data.length === 0) return null;
  return (
    <ul className="flex flex-col gap-2">
      {data.map((s) => (
        <li key={`${s.week}-${s.label}`}>
          <Link
            href={`/app/silownia?dzien=${day}`}
            className="flex min-h-11 items-center justify-between gap-3 rounded-lg border border-line px-4 text-sm font-semibold text-ink hover:border-line-strong focus-visible:outline-2 focus-visible:outline-accent"
          >
            <span>{t("strength.calendar.openSession", { label: s.label })}</span>
            <span className="text-sm font-normal text-muted">{s.done ? t("strength.calendar.done") : t("strength.calendar.planned")}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
