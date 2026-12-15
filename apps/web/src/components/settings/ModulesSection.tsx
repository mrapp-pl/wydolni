"use client";

import { useState } from "react";
import { APP_MODULES, toggleModule, type AppModule } from "@wydolni/core";
import { t } from "@wydolni/ui-tokens/i18n";
import { SectionTitle } from "@/components/plan/ui";
import { Card } from "@/components/ui/Card";
import { useAccount } from "@/lib/account";
import { saveModules, useModules } from "@/lib/modules";
import { useUserType } from "@/lib/user-type";

const LABELS: Record<AppModule, { label: Parameters<typeof t>[0]; hint: Parameters<typeof t>[0] }> = {
  running: { label: "settings.modulesChoice.running", hint: "settings.modulesChoice.runningHint" },
  nutrition: { label: "settings.modulesChoice.nutrition", hint: "settings.modulesChoice.nutritionHint" },
  strength: { label: "settings.modulesChoice.strength", hint: "settings.modulesChoice.strengthHint" },
  coach: { label: "settings.modulesChoice.coach", hint: "settings.modulesChoice.coachHint" },
};

/**
 * Wybór modułów: wyłączony znika z menu, dane zostają. Bez wcześniejszego wyboru pokazuje to, co menu pokazuje dziś
 * (dolny pasek ma „Jedzenie” w każdym trybie, więc „runner” widzi bieganie i żywienie).
 * Po zalogowaniu wybór leży na koncie — ten sam w telefonie i w przeglądarce.
 */
export function ModulesSection() {
  const chosen = useModules();
  const type = useUserType();
  const current: AppModule[] = chosen ?? (type === "lifestyle" ? ["nutrition"] : ["running", "nutrition"]);
  const signedIn = useAccount().status === "signedIn";
  const [failed, setFailed] = useState(false);
  const toggle = (module: AppModule, on: boolean) => {
    setFailed(false);
    saveModules(toggleModule(current, module, on)).catch(() => setFailed(true));
  };
  return (
    <Card aria-labelledby="settings-modules" className="flex flex-col gap-3">
      <div id="settings-modules">
        <SectionTitle>{t("settings.modulesChoice.title")}</SectionTitle>
      </div>
      <p className="text-sm text-muted">{t("settings.modulesChoice.lead")}</p>
      <ul className="flex flex-col">
        {APP_MODULES.map((module) => (
          <li key={module} className="border-t border-line first:border-t-0">
            <label className="flex min-h-14 cursor-pointer items-center gap-3 py-2">
              <input
                type="checkbox"
                className="size-6 accent-[var(--accent)]"
                checked={current.includes(module)}
                onChange={(e) => toggle(module, e.target.checked)}
              />
              <span className="flex flex-col">
                <span className="text-md font-medium text-ink">{t(LABELS[module].label)}</span>
                <span className="text-sm text-muted">{t(LABELS[module].hint)}</span>
              </span>
            </label>
          </li>
        ))}
      </ul>
      <p className="text-sm text-muted" role="status">
        {failed ? t("settings.modulesChoice.saveFailed") : chosen ? t(signedIn ? "settings.modulesChoice.savedAccount" : "settings.modulesChoice.saved") : ""}
      </p>
    </Card>
  );
}
