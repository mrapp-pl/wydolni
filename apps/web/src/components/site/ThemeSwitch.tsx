"use client";

import { Segmented } from "@/components/plan/Segmented";
import { setTheme, useTheme } from "@/lib/use-theme";

export type ThemeSwitchLabels = { title: string; group: string; system: string; light: string; dark: string };

/**
 * Auto / light / dark switch for public pages (same storage as Settings). Hidden in print.
 * Labels come in as props from a server component so the client bundle does not carry the i18n dictionary.
 */
export function ThemeSwitch({ labels }: { labels: ThemeSwitchLabels }) {
  const theme = useTheme();
  return (
    <div className="flex flex-wrap items-center gap-3 print:hidden">
      <span className="text-sm text-muted">{labels.title}</span>
      <Segmented
        label={labels.group}
        value={theme}
        options={[
          { value: "system", label: labels.system },
          { value: "light", label: labels.light },
          { value: "dark", label: labels.dark },
        ]}
        onChange={setTheme}
      />
    </div>
  );
}
