"use client";

import { APP_MODULES, toggleModule, type AppModule } from "@wydolni/core";
import { t } from "@wydolni/ui-tokens/i18n";
import { SectionTitle } from "@/components/plan/ui";
import { Card } from "@/components/ui/Card";
import { saveModules, useModules } from "@/lib/modules";
import { useUserType } from "@/lib/user-type";

export const MODULE_LABELS: Record<AppModule, { label: Parameters<typeof t>[0]; hint: Parameters<typeof t>[0] }> = {
  running: { label: "settings.modulesChoice.running", hint: "settings.modulesChoice.runningHint" },
  nutrition: { label: "settings.modulesChoice.nutrition", hint: "settings.modulesChoice.nutritionHint" },
  strength: { label: "settings.modulesChoice.strength", hint: "settings.modulesChoice.strengthHint" },
  coach: { label: "settings.modulesChoice.coach", hint: "settings.modulesChoice.coachHint" },
};

/** Wybór modułów: wyłączony znika z menu, dane zostają. Bez wcześniejszego wyboru pokazuje to, co menu pokazuje dziś. */
export function ModulesSection() {
  const chosen = useModules();
  const type = useUserType();
  const current: AppModule[] = chosen ?? (type === "lifestyle" ? ["nutrition"] : ["running", "nutrition"]);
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
                onChange={(e) => saveModules(toggleModule(current, module, e.target.checked))}
              />
              <span className="flex flex-col">
                <span className="text-md font-medium text-ink">{t(MODULE_LABELS[module].label)}</span>
                <span className="text-sm text-muted">{t(MODULE_LABELS[module].hint)}</span>
              </span>
            </label>
          </li>
        ))}
      </ul>
      <p className="text-sm text-muted" role="status">
        {chosen ? t("settings.modulesChoice.saved") : ""}
      </p>
    </Card>
  );
}
