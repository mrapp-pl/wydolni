"use client";

import type { ReactNode } from "react";
import { MORNING_END_HOUR, type TodayActionKind, type TodayActions as Actions } from "@wydolni/core/today-focus";
import { t } from "@wydolni/ui-tokens/i18n";
import { ADD_WORKOUT_HASH } from "@/components/journal/links";
import { MEAL_FOCUS_HREF, WELLNESS_HREF } from "@/components/nutrition/focus-link";
import { FEELING_HASH } from "@/components/plan/AdaptPanel";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Icon, type IconName } from "@/components/ui/Icon";
import { useSave } from "@/components/ui/useSave";

const ICON: Record<TodayActionKind, IconName> = {
  race: "races",
  confirm: "check",
  adjust: "plan",
  strength: "strength",
  meal: "nutrition",
  weight: "scale",
  workout: "plus",
};

/**
 * The one primary action of Today and everything else behind "Więcej" (#2316). Which action it is comes from core
 * (`todayActions`); this component only words it and links to the existing screens.
 */
export function TodayActions({
  actions,
  hour,
  confirmLabel,
  raceHref,
  onConfirm,
  children,
}: {
  actions: Actions;
  hour: number | null;
  /** name of the session "Zrobione" marks, when the day has more than one */
  confirmLabel?: string | null;
  raceHref: string;
  onConfirm: () => Promise<void>;
  /** session options (10 minutes, watch file, "Nie chce mi się") */
  children?: ReactNode;
}) {
  const save = useSave();

  const label = (kind: TodayActionKind, primary: boolean): string => {
    if (kind === "race") return t("dashboard.focus.race");
    if (kind === "confirm") return confirmLabel ? t("dashboard.focus.confirmNamed", { what: confirmLabel }) : t("dashboard.focus.confirm");
    if (kind === "adjust") return primary ? t("dashboard.focus.adjust") : t("plan.adapt.open");
    if (kind === "strength") return t("strength.today.open");
    if (kind === "meal") return primary && hour !== null && hour < MORNING_END_HOUR ? t("dashboard.focus.breakfast") : t("dashboard.focus.meal");
    return t(`dashboard.focus.${kind}`);
  };
  const href: Record<Exclude<TodayActionKind, "confirm">, string> = {
    race: raceHref,
    adjust: `/app/plan${FEELING_HASH}`,
    strength: "/app/silownia",
    meal: MEAL_FOCUS_HREF,
    weight: WELLNESS_HREF,
    workout: `/app/dziennik${ADD_WORKOUT_HASH}`,
  };
  const action = (kind: TodayActionKind, primary: boolean) => {
    const variant = primary ? "primary" : "secondary";
    const content = (
      <>
        <Icon name={ICON[kind]} size={18} />
        {label(kind, primary)}
      </>
    );
    return kind === "confirm" ? (
      <Button variant={variant} disabled={save.busy} onClick={() => void save.run(onConfirm)}>
        {content}
      </Button>
    ) : (
      <ButtonLink href={href[kind]} variant={variant}>
        {content}
      </ButtonLink>
    );
  };

  const hasMore = actions.more.length > 0 || Boolean(children);
  if (!actions.primary && !hasMore) return null;
  return (
    <div className="flex flex-col gap-2" data-testid="today-actions">
      {actions.primary ? <div>{action(actions.primary, true)}</div> : null}
      {save.error ? (
        <p role="alert" className="text-sm text-bad">
          {t("common.saveError")}
        </p>
      ) : null}
      {hasMore ? (
        <details className="group">
          <summary className="flex min-h-11 w-fit cursor-pointer items-center gap-2 text-sm font-semibold text-ink">
            {t("dashboard.focus.more")}
            <Icon name="chevronRight" size={16} className="text-muted transition-transform group-open:rotate-90" />
          </summary>
          <div className="flex flex-col gap-4 pt-1">
            {actions.more.length > 0 ? (
              <ul className="flex flex-wrap gap-2">
                {actions.more.map((kind) => (
                  <li key={kind}>{action(kind, false)}</li>
                ))}
              </ul>
            ) : null}
            {children}
          </div>
        </details>
      ) : null}
    </div>
  );
}
