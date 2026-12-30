"use client";

import type { ReactNode } from "react";
import { t } from "@wydolni/ui-tokens/i18n";
import { ButtonLink } from "@/components/ui/Button";
import { Notice } from "@/components/ui/Notice";
import { useStrengthOn } from "@/lib/coaching";
import { useModules } from "@/lib/modules";

/** True only for an explicit choice without strength: on the server and before the choice is read `modules` is null. */
function useStrengthSwitchedOff(): boolean {
  const modules = useModules();
  const on = useStrengthOn();
  return modules !== null && !on;
}

/** Direct URL of a strength screen with the module off: the screen still works, a short hint says where to switch it on. */
export function StrengthModuleHint() {
  if (!useStrengthSwitchedOff()) return null;
  return (
    <Notice tone="info">
      <p>{t("strength.moduleOff.text")}</p>
      <div className="mt-3">
        <ButtonLink href="/app/ustawienia" variant="secondary">{t("strength.moduleOff.action")}</ButtonLink>
      </div>
    </Notice>
  );
}

/** For strength screens that hold no records of the user: with the module off only the hint shows. */
export function StrengthModuleGate({ children }: { children: ReactNode }) {
  return useStrengthSwitchedOff() ? <StrengthModuleHint /> : children;
}

export const READY_PLANS_HREF = "/app/silownia/gotowe-plany";

/** Ways from the strength screens to the ready plans and the exercise browser; hidden while the module is off. */
export function StrengthLinks() {
  if (useStrengthSwitchedOff()) return null;
  return (
    <div className="flex flex-wrap gap-2">
      <ButtonLink href={READY_PLANS_HREF} variant="secondary">{t("strength.ready.open")}</ButtonLink>
      <ButtonLink href="/app/silownia/cwiczenia" variant="secondary">{t("strength.browse.open")}</ButtonLink>
    </div>
  );
}
