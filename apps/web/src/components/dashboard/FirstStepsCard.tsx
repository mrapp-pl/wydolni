"use client";

import { FIRST_RUN_DISMISS_KEY, type FirstStep, type FirstStepsList } from "@wydolni/core/first-run";
import { t } from "@wydolni/ui-tokens/i18n";
import { MEAL_FOCUS_HREF } from "@/components/nutrition/focus-link";
import { CoachPlansLine } from "@/components/plan/CoachPlansLine";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Disclosure } from "@/components/ui/Disclosure";
import { Icon } from "@/components/ui/Icon";
import { SectionTitle } from "@/components/ui/SectionTitle";

const HREF: Record<FirstStep, string> = {
  history: "/app/polaczenia",
  meal: MEAL_FOCUS_HREF,
  strengthPlan: "/app/trener/silowy",
  profile: "/app/profil",
  modules: "/app/ustawienia#settings-modules",
  goal: "/app/cele",
};
const COACH_HREF = "/app/ustawienia#settings-coach";

export function readFirstStepsDismissed(): boolean {
  try {
    return window.localStorage.getItem(FIRST_RUN_DISMISS_KEY) === "1";
  } catch {
    return false;
  }
}

function dismiss(): void {
  try {
    window.localStorage.setItem(FIRST_RUN_DISMISS_KEY, "1");
  } catch {
    // no browser storage: hidden for this visit only
  }
}

/** Steps in order; the first open one carries the button, later ones are plain links, done ones are ticked. */
function Steps({ list, running, primary }: { list: FirstStepsList; running: boolean; primary: boolean }) {
  return (
    <ol className="flex flex-col divide-y divide-line">
      {list.steps.map(({ key, done }, i) => {
        const text = running ? key : key === "profile" ? "profileFood" : key === "goal" ? "goalFood" : key;
        const current = key === list.next;
        const href = key === "profile" && !running ? "/app/zywienie" : HREF[key];
        return (
          <li key={key} className="flex items-start gap-3 py-3" aria-current={current ? "step" : undefined}>
            <span
              aria-hidden="true"
              className={["flex size-7 shrink-0 items-center justify-center rounded-pill text-sm font-semibold", done ? "bg-accent-soft text-ok" : "bg-lane text-ink"].join(" ")}
            >
              {done ? <Icon name="check" size={16} /> : i + 1}
            </span>
            <div className="flex min-w-0 flex-1 flex-col items-start gap-1">
              {done ? (
                <p className="py-0.5 text-md text-muted">
                  {t(`dashboard.firstSteps.${text}.title`)}
                  <span className="sr-only">, {t("dashboard.firstSteps.done")}</span>
                </p>
              ) : (
                <>
                  <p className="py-0.5 text-md font-semibold text-ink">{t(`dashboard.firstSteps.${text}.title`)}</p>
                  <p className="text-sm text-muted">{t(`dashboard.firstSteps.${text}.hint`)}</p>
                  <div className="flex flex-wrap gap-2 pt-1">
                    <ButtonLink href={href} variant={current && primary ? "primary" : "secondary"} size={current ? "md" : "sm"}>
                      {t(`dashboard.firstSteps.${text}.go`)}
                    </ButtonLink>
                    {key === "goal" && running ? (
                      <ButtonLink href={COACH_HREF} variant="secondary" size={current ? "md" : "sm"}>
                        {t("dashboard.firstSteps.invite")}
                      </ButtonLink>
                    ) : null}
                  </div>
                </>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

/**
 * First steps (#2315): on an empty account the whole screen, later one folded line below today's things. It hides itself
 * when everything is done; the only thing it stores is the dismissal, in this browser.
 */
export function FirstStepsCard({ list, running, folded, onDismiss }: { list: FirstStepsList; running: boolean; folded: boolean; onDismiss: () => void }) {
  if (list.next === null) return null;
  const skip = (
    <Button
      variant="ghost"
      size="sm"
      className="min-h-11"
      onClick={() => {
        dismiss();
        onDismiss();
      }}
    >
      {t("dashboard.firstSteps.dismiss")}
    </Button>
  );
  if (folded) {
    return (
      <Disclosure summary={t("dashboard.firstSteps.summary", { done: list.done, total: list.steps.length })}>
        <Steps list={list} running={running} primary={false} />
        {skip}
      </Disclosure>
    );
  }
  return (
    <Card className="flex flex-col gap-1">
      <SectionTitle size="lg" note={t("dashboard.firstSteps.lead")}>
        {t("dashboard.firstSteps.title")}
      </SectionTitle>
      <CoachPlansLine />
      <Steps list={list} running={running} primary />
      <div>{skip}</div>
    </Card>
  );
}
