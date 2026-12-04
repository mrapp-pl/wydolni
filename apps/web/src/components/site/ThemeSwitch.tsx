"use client";

import { setTheme, useTheme } from "@/lib/use-theme";
import type { ThemeChoice } from "@/lib/theme";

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
      <div className="inline-flex gap-0.5 rounded-card bg-lane p-0.5">
        {options.map((o) => (
          <label
            key={o.value}
            className={[
              "flex min-h-8 cursor-pointer items-center rounded-pill px-3 text-sm transition-colors pointer-coarse:min-h-11 has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent",
              theme === o.value ? "bg-ink font-semibold text-bg" : "font-medium text-muted hover:text-ink",
            ].join(" ")}
          >
            <input type="radio" name="site-theme" value={o.value} checked={theme === o.value} onChange={() => setTheme(o.value)} className="sr-only" />
            {o.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
