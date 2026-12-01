"use client";

import { t } from "@wydolni/ui-tokens/i18n";

const VALUES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as const;

/** Ocena wysiłku 1–10 jednym dotknięciem (grupa przełączników; aktywna wartość zaznaczona). */
export function RpePicker({ value, onChange }: { value: number | null; onChange: (value: number | null) => void }) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="text-md font-semibold text-ink">{t("journal.rpe.title")}</legend>
      <p className="max-w-prose text-sm text-muted">{t("journal.rpe.lead")}</p>
      <div className="grid grid-cols-5 gap-2 sm:grid-cols-10 sm:gap-1">
        {VALUES.map((v) => {
          const active = value === v;
          return (
            <button
              key={v}
              type="button"
              aria-pressed={active}
              aria-label={t("journal.rpe.pick", { value: v })}
              onClick={() => onChange(active ? null : v)}
              className={[
                "font-numeric flex min-h-11 min-w-11 items-center justify-center rounded-control border text-md font-semibold",
                active ? "border-accent bg-accent text-on-accent" : "border-line bg-surface text-ink hover:border-accent",
              ].join(" ")}
            >
              {v}
            </button>
          );
        })}
      </div>
      <p className="text-sm text-muted">{t("journal.rpe.scale")}</p>
    </fieldset>
  );
}
