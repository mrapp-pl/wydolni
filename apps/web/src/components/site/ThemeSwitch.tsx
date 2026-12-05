"use client";

import { setTheme, useTheme } from "@/lib/use-theme";
import type { ThemeChoice } from "@/lib/theme";
import { SegmentedRadio } from "@/components/ui/SegmentedRadio";

export type ThemeSwitchLabels = { title: string; group: string; system: string; light: string; dark: string };

/**
 * Auto / light / dark switch for public pages (same storage as Settings). Hidden in print.
 * Native radio inputs: the browser provides arrow-key navigation and checked state, and the component stays tiny.
 * Labels come in as props from a server component so the client bundle does not carry the i18n dictionary.
 */
export function ThemeSwitch({ labels }: { labels: ThemeSwitchLabels }) {
  const theme = useTheme();
  const options: { value: ThemeChoice; label: string }[] = [
    { value: "system", label: labels.system },
    { value: "light", label: labels.light },
    { value: "dark", label: labels.dark },
  ];
  return (
    <fieldset className="flex flex-wrap items-center gap-3 print:hidden">
      <legend className="sr-only">{labels.group}</legend>
      <span aria-hidden="true" className="text-sm text-muted">
        {labels.title}
      </span>
      <SegmentedRadio name="site-theme" value={theme} options={options} onChange={setTheme} />
    </fieldset>
  );
}
