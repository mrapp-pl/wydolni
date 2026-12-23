"use client";

import { isModuleOn } from "@wydolni/core/app-modules";
import { t } from "@wydolni/ui-tokens/i18n";
import { ButtonLink } from "@/components/ui/Button";
import { Notice } from "@/components/ui/Notice";
import { useModules } from "@/lib/modules";

/** Direct URL of a strength screen with the module off: the screen still works, a short hint says where to switch it on. */
export function StrengthModuleHint() {
  const modules = useModules();
  // On the server and before the choice is read `modules` is null; show the hint only for an explicit choice without strength.
  if (modules === null || isModuleOn(modules, "strength")) return null;
  return (
    <Notice tone="info">
      <p>{t("strength.moduleOff.text")}</p>
      <div className="mt-3">
        <ButtonLink href="/app/ustawienia" variant="secondary">{t("strength.moduleOff.action")}</ButtonLink>
      </div>
    </Notice>
  );
}
