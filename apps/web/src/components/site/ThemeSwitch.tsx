"use client";

import { useId } from "react";
import { setTheme, useTheme } from "@/lib/theme-store";
import type { ThemeChoice } from "@/lib/theme";

export type ThemeSwitchLabels = { label: string; system: string; light: string; dark: string };

/**
 * Three-way theme switch for public pages (footer, phone menu sheet). Labels come from the server. Hidden in print.
 * Native radio inputs: arrow keys, group label and checked state come from the browser, so no extra JS is needed
 * (keeps the interactive-page bundle budget intact).
 */
export function ThemeSwitch({ labels }: { labels: ThemeSwitchLabels }) {
  const theme = useTheme();
  const name = useId();
  const options: readonly { value: ThemeChoice; label: string }[] = [
    { value: "system", label: labels.system },
    { value: "light", label: labels.light },
    { value: "dark", label: labels.dark },
  ];
  return (
    <fieldset className="inline-flex flex-wrap gap-0.5 self-start rounded-card bg-lane p-0.5 print:hidden">
      <legend className="sr-only">{labels.label}</legend>
      {options.map((o) => (
        <label key={o.value} className="relative">
          <input
            type="radio"
            name={name}
            value={o.value}
            checked={theme === o.value}
            onChange={() => setTheme(o.value)}
            className="peer absolute inset-0 size-full cursor-pointer opacity-0"
          />
          <span className="flex min-h-8 items-center rounded-pill px-3 text-sm font-medium text-muted transition-colors pointer-coarse:min-h-11 peer-checked:bg-ink peer-checked:font-semibold peer-checked:text-bg peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2">
            {o.label}
          </span>
        </label>
      ))}
    </fieldset>
  );
}
