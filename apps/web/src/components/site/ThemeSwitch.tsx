"use client";

import { t } from "@wydolni/ui-tokens/i18n";
import { Segmented } from "@/components/plan/Segmented";
import { setTheme, useTheme } from "@/lib/use-theme";

/** Auto / light / dark switch for public pages (same storage and strings as Settings). Hidden in print. */
export function ThemeSwitch() {
  const theme = useTheme();
  return (
    <div className="flex flex-wrap items-center gap-3 print:hidden">
      <span className="text-sm text-muted">{t("settings.theme.title")}</span>
      <Segmented
        label={t("settings.theme.label")}
        value={theme}
        options={[
          { value: "system", label: t("settings.theme.system") },
          { value: "light", label: t("settings.theme.light") },
          { value: "dark", label: t("settings.theme.dark") },
        ]}
        onChange={setTheme}
      />
    </div>
  );
}
