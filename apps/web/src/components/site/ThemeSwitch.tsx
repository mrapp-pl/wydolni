"use client";

import { Segmented } from "@/components/plan/Segmented";
import { setTheme, useTheme } from "@/lib/theme-store";
import type { ThemeChoice } from "@/lib/theme";

export type ThemeSwitchLabels = { label: string; system: string; light: string; dark: string };

/** Three-way theme switch for public pages (footer, phone menu sheet). Labels come from the server. Hidden in print. */
export function ThemeSwitch({ labels }: { labels: ThemeSwitchLabels }) {
  const theme = useTheme();
  return (
    <div className="print:hidden">
      <Segmented<ThemeChoice>
        label={labels.label}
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
