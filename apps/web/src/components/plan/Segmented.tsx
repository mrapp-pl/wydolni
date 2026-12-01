"use client";

import { useRef, type KeyboardEvent } from "react";
import { segmentedTarget } from "./segmented-keys";

/** Przełącznik kilku opcji (radio) jako przyciski. */
export function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
  size = "md",
}: {
  label: string;
  value: T;
  options: readonly { value: T; label: string }[];
  onChange: (value: T) => void;
  size?: "sm" | "md";
}) {
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const selected = options.findIndex((o) => o.value === value);
  // Roving tabindex: do grupy wchodzi się Tabem raz (wybrana opcja, a bez wyboru — pierwsza).
  const stop = selected < 0 ? 0 : selected;

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const next = segmentedTarget(event.key, selected, options.length);
    if (next === null) return;
    event.preventDefault();
    const option = options[next];
    if (!option) return;
    onChange(option.value);
    buttons.current[next]?.focus();
  }

  return (
    <div role="radiogroup" aria-label={label} onKeyDown={onKeyDown} className="inline-flex flex-wrap gap-0.5 self-start rounded-card bg-lane p-0.5">
      {options.map((o, i) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            ref={(el) => {
              buttons.current[i] = el;
            }}
            type="button"
            role="radio"
            aria-checked={active}
            tabIndex={i === stop ? 0 : -1}
            onClick={() => onChange(o.value)}
            className={[
              "min-h-8 rounded-pill px-3 text-sm transition-colors pointer-coarse:min-h-11",
              size === "sm" ? "min-w-8" : "",
              active ? "bg-ink font-semibold text-bg" : "font-medium text-muted hover:text-ink",
            ].join(" ")}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
