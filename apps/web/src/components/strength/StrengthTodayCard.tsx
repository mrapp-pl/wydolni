"use client";

import { isModuleOn } from "@wydolni/core";
import { pickSession, sessionProgress } from "@wydolni/core/strength-session";
import { t } from "@wydolni/ui-tokens/i18n";
import { useLocalData } from "@/components/plan/data";
import { SectionTitle } from "@/components/plan/ui";
import { ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { useModules } from "@/lib/modules";
import { strengthRepo } from "./data";

async function load(today: string) {
  const repo = strengthRepo();
  const program = (await repo.listPrograms())[0];
  if (!program) return { title: "", session: null, progress: null, today, empty: true };
  const loaded = await repo.load(program.id);
  const chosen = loaded ? pickSession(loaded.sessions, today) : null;
  return chosen ? { title: program.title, session: chosen.session, progress: sessionProgress(chosen.items), today, empty: false } : { title: program.title, session: null, progress: null, today, empty: false };
}

/** Pulpit: najbliższy trening siłowy (tylko z włączonym modułem siłowym). Bez planu — skrót do edytora. */
export function StrengthTodayCard() {
  const on = isModuleOn(useModules(), "strength");
  const { data } = useLocalData(load, on ? "on" : "off");
  if (!on || data === null) return null;
  if (data.empty) {
    return (
      <Card className="flex flex-col gap-3">
        <SectionTitle>{t("strength.today.title")}</SectionTitle>
        <p className="max-w-prose text-md text-muted">{t("strength.athlete.emptyText")}</p>
        <div>
          <ButtonLink href="/app/trener/silowy" variant="secondary">{t("strength.athlete.emptyAction")}</ButtonLink>
        </div>
      </Card>
    );
  }
  const { session, progress } = data;
  const label = session ? t("strength.athlete.sessionLabel", { week: session.week, label: session.label }) : data.title;
  const progressText = progress ? t("strength.athlete.progress", { done: progress.finished, total: progress.total }) : "";
  return (
    <Card className="flex flex-col gap-3">
      <SectionTitle>{session?.plannedOn === data.today ? t("strength.today.titleToday") : t("strength.today.title")}</SectionTitle>
      <p className="text-md font-semibold text-ink">{label}</p>
      {progress && progress.total > 0 ? (
        <div className="flex flex-col gap-2">
          <p className="text-sm text-muted">{progress.complete ? t("strength.athlete.complete") : progressText}</p>
          <ProgressBar fraction={progress.finished / progress.total} label={progressText} />
        </div>
      ) : null}
      <div>
        <ButtonLink href="/app/silownia" variant="secondary">{t("strength.today.open")}</ButtonLink>
      </div>
    </Card>
  );
}
