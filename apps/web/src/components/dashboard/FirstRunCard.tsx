"use client";

import { useState } from "react";
import { t } from "@wydolni/ui-tokens/i18n";
import { ADD_WORKOUT_HASH } from "@/components/journal/links";
import { CoachPlansLine } from "@/components/plan/CoachPlansLine";
import { RUN_WALK_HASH } from "@/components/plan/RunWalkPanel";
import { Button, ButtonLink } from "@/components/ui/Button";
import { StepFlow } from "@/components/ui/StepFlow";
import {
  firstRunChoices,
  FIRST_RUN_DISMISS_KEY,
  type FirstRunChoice,
} from "@wydolni/core/first-run";

const HREF: Record<FirstRunChoice, string> = {
  plan: `/app/plan${RUN_WALK_HASH.zero}`,
  meal: "/app/zywienie",
  workout: `/app/dziennik${ADD_WORKOUT_HASH}`,
};

function readDismissed(): boolean {
  try {
    return window.localStorage.getItem(FIRST_RUN_DISMISS_KEY) === "1";
  } catch {
    return false;
  }
}

/**
 * Pierwsze uruchomienie pulpitu (kierunek §5.6): jedno pytanie naraz — od czego zacząć — potem jeden przycisk
 * do właściwego ekranu. Można pominąć (zapamiętane w przeglądarce, bez danych w bazie); gdy pojawi się pierwszy
 * plan, trening lub posiłek, pulpit wraca do zwykłego widoku sam. Zwraca null po pominięciu.
 */
export function FirstRunCard({
  userType,
  onDismiss,
}: {
  userType: "runner" | "lifestyle" | "both";
  onDismiss: () => void;
}) {
  const [choice, setChoice] = useState<FirstRunChoice | null>(null);
  const choices = firstRunChoices(userType);

  const skip = (
    <Button
      variant="ghost"
      size="sm"
      className="min-h-11"
      onClick={() => {
        try {
          window.localStorage.setItem(FIRST_RUN_DISMISS_KEY, "1");
        } catch {
          /* bez pamięci przeglądarki pominięcie działa do odświeżenia */
        }
        onDismiss();
      }}
    >
      {t("dashboard.firstRun.skip")}
    </Button>
  );

  if (!choice) {
    return (
      <StepFlow
        step={1}
        total={2}
        progressLabel={t("dashboard.firstRun.progress", { n: 1, total: 2 })}
        title={t("dashboard.firstRun.question")}
        hint={t("dashboard.firstRun.hint")}
        actions={skip}
      >
        <CoachPlansLine />
        <ul className="flex flex-col gap-2">
          {choices.map((c) => (
            <li key={c}>
              <button
                type="button"
                onClick={() => setChoice(c)}
                className="flex min-h-11 w-full flex-col items-start rounded-control border border-line px-3 py-3 text-left hover:border-accent focus-visible:border-accent"
              >
                <span className="text-md font-semibold text-ink">
                  {t(`dashboard.firstRun.${c}`)}
                </span>
                <span className="text-sm text-muted">
                  {t(`dashboard.firstRun.${c}Hint`)}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </StepFlow>
    );
  }

  return (
    <StepFlow
      step={2}
      total={2}
      progressLabel={t("dashboard.firstRun.progress", { n: 2, total: 2 })}
      title={t(`dashboard.firstRun.${choice}Title`)}
      hint={t(`dashboard.firstRun.${choice}Next`)}
      actions={
        <>
          <Button variant="ghost" size="sm" className="min-h-11" onClick={() => setChoice(null)}>
            {t("dashboard.firstRun.back")}
          </Button>
          <ButtonLink href={HREF[choice]}>
            {t(`dashboard.firstRun.${choice}Go`)}
          </ButtonLink>
        </>
      }
    />
  );
}

export { readDismissed as readFirstRunDismissed };
