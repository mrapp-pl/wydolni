"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  RUN_WALK_LEVELS,
  RUN_WALK_MINUTES,
  buildRunWalkSession,
  type RunWalkLevel,
  type RunWalkMinutes,
} from "@wydolni/core/run-walk";
import { formatDurationWords } from "@wydolni/core/time";
import { t } from "@wydolni/ui-tokens/i18n";
import { PrintFooter } from "@/components/site/PrintFooter";
import { Button } from "@/components/ui/Button";
import { useTransientState } from "@/components/ui/useTransientState";
import { SelectField } from "./fields";
import { RunWalkTable } from "./RunWalkTable";

const isLevel = (v: string | null): v is RunWalkLevel => RUN_WALK_LEVELS.includes(v as RunWalkLevel);
const toMinutes = (v: string | null): RunWalkMinutes | null => {
  const n = Number(v);
  return RUN_WALK_MINUTES.find((m) => m === n) ?? null;
};

/** „Marszobieg na dziś”: poziom i czas z adresu (?p=dobrze&m=30), lista odcinków, wydruk, kopiowanie tekstu. */
export function RunWalkDayTool() {
  const params = useSearchParams();
  const [level, setLevel] = useState<RunWalkLevel>(() => {
    const p = params.get("p");
    return isLevel(p) ? p : "pierwszy-raz";
  });
  const [minutes, setMinutes] = useState<RunWalkMinutes>(() => toMinutes(params.get("m")) ?? 30);
  const [message, setMessage] = useTransientState("");

  const sync = (p: RunWalkLevel, m: RunWalkMinutes) => window.history.replaceState(null, "", `?p=${p}&m=${m}`);
  const session = buildRunWalkSession({ level, minutes });
  const lines = session.segments.map((s) => `${t(`calc.runWalkDay.kinds.${s.kind}`)}: ${formatDurationWords(s.seconds)}`);
  const summary = t("calc.runWalkDay.summary", { total: minutes, run: Math.round(session.runSeconds / 60) });

  const copy = async () => {
    const text = [`${t("calc.runWalkDay.printTitle")} (${t(`calc.runWalkDay.levels.${level}`)}, ${t("calc.runWalkDay.minutesOption", { n: minutes })})`, ...lines, summary, t("calc.runWalkDay.footer")].join("\n");
    try {
      await navigator.clipboard.writeText(text);
      setMessage(t("calc.runWalkDay.copied"));
    } catch {
      setMessage(t("calc.runWalkDay.copyFailed"));
    }
  };

  return (
    <div className="print-area flex flex-col gap-6">
      <div className="grid gap-3 sm:grid-cols-2 print:hidden">
        <SelectField
          label={t("calc.runWalkDay.level")}
          value={level}
          options={RUN_WALK_LEVELS.map((l) => ({ value: l, label: t(`calc.runWalkDay.levels.${l}`) }))}
          onChange={(l) => {
            setLevel(l);
            sync(l, minutes);
          }}
        />
        <SelectField
          label={t("calc.runWalkDay.minutes")}
          value={String(minutes)}
          options={RUN_WALK_MINUTES.map((m) => ({ value: String(m), label: t("calc.runWalkDay.minutesOption", { n: m }) }))}
          onChange={(v) => {
            const m = toMinutes(v) ?? 30;
            setMinutes(m);
            sync(level, m);
          }}
        />
      </div>

      <div className="flex flex-col gap-4">
        <p className="hidden text-lg font-bold print:block">
          {t("calc.runWalkDay.printTitle")}: {t(`calc.runWalkDay.levels.${level}`)}, {t("calc.runWalkDay.minutesOption", { n: minutes })}
        </p>
        <RunWalkTable session={session} />
        <p className="text-md text-ink">{summary}</p>
        <PrintFooter path="/narzedzia/marszobieg" />
      </div>

      <div className="flex flex-wrap items-center gap-3 print:hidden">
        <Button type="button" onClick={() => window.print()}>
          {t("calc.runWalkDay.print")}
        </Button>
        <Button type="button" variant="secondary" onClick={copy}>
          {t("calc.runWalkDay.copy")}
        </Button>
        <span role="status" className="text-sm text-muted">
          {message}
        </span>
      </div>
    </div>
  );
}
