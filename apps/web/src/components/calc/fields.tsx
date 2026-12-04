"use client";

import { useId, type ReactNode } from "react";
import { ResultPeek } from "./ResultPeek";
import {
  parseClock,
  parseDecimal,
  paceToPerKm,
  RACE_DISTANCES,
  toKm,
  type DistanceUnit,
  type RaceDistanceId,
} from "@wydolni/core/calculators";
import { t } from "@wydolni/ui-tokens/i18n";
import { Field } from "@/components/ui/Field";
import { fieldClass, SelectField, numberValue, CalcField, LiveAnnounce, type Option } from "./fields-base";

export { fieldClass, SelectField, numberValue, CalcField, LiveAnnounce };

// Wspólne pola kalkulatorów. Wartości trzymamy jako tekst (to, co wpisał człowiek),
// a liczby wyciągamy helperami z @wydolni/core — bez eval i bez własnego parsowania.

/** Przełącznik kilku wariantów (radio). */
export function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
  hideLabel,
}: {
  label: string;
  value: T;
  options: Option<T>[];
  onChange: (value: T) => void;
  /** etykieta tylko dla czytników ekranu (gdy obok jest nagłówek) */
  hideLabel?: boolean;
}) {
  const name = useId();
  return (
    <fieldset className="flex flex-col gap-1">
      <legend className={hideLabel ? "sr-only" : "mb-1 text-sm font-medium text-ink"}>{label}</legend>
      {/* Ten sam wygląd co przełączniki planu i żywienia: wybrana opcja wypełniona tuszem, bez zieleni marki. */}
      <div className="flex w-fit max-w-full flex-wrap gap-0.5 rounded-card bg-lane p-0.5">
        {options.map((option) => {
          const checked = option.value === value;
          return (
            <label
              key={option.value}
              className={[
                "flex min-h-8 cursor-pointer items-center rounded-pill px-3 text-sm pointer-coarse:min-h-11 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-accent",
                checked ? "bg-ink font-semibold text-bg" : "font-medium text-muted hover:text-ink",
              ].join(" ")}
            >
              <input
                type="radio"
                name={name}
                value={option.value}
                checked={checked}
                onChange={() => onChange(option.value)}
                className="sr-only"
              />
              {option.label}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

export function UnitSwitch({ value, onChange }: { value: DistanceUnit; onChange: (unit: DistanceUnit) => void }) {
  return (
    <Segmented
      label={t("calc.common.unit")}
      value={value}
      onChange={onChange}
      options={[
        { value: "km", label: t("calc.common.km") },
        { value: "mi", label: t("calc.common.mi") },
      ]}
    />
  );
}

// --- dystans ------------------------------------------------------------------

export type DistanceChoice = RaceDistanceId | "custom";
export type DistanceValue = { choice: DistanceChoice; custom: string };

export const distanceOptions = (withCustom: boolean): Option<DistanceChoice>[] => [
  ...RACE_DISTANCES.map((d) => ({ value: d.id as DistanceChoice, label: t(`calc.distances.${d.id}`) })),
  ...(withCustom ? [{ value: "custom" as const, label: t("calc.common.distanceOther") }] : []),
];

/** km z wyboru; null = brak lub błędna wartość. */
export function distanceKm(value: DistanceValue, unit: DistanceUnit): number | null {
  if (value.choice !== "custom") return RACE_DISTANCES.find((d) => d.id === value.choice)!.km;
  const n = parseDecimal(value.custom);
  return n !== null && n > 0 ? toKm(n, unit) : null;
}

export function DistanceField({
  value,
  onChange,
  unit = "km",
  label = t("calc.common.distance"),
  withCustom = true,
}: {
  value: DistanceValue;
  onChange: (value: DistanceValue) => void;
  unit?: DistanceUnit;
  label?: string;
  withCustom?: boolean;
}) {
  const customError = value.custom.trim() !== "" && distanceKm(value, unit) === null ? t("calc.common.errors.distance") : undefined;
  return (
    <div className="flex flex-col gap-3">
      <SelectField label={label} value={value.choice} options={distanceOptions(withCustom)} onChange={(choice) => onChange({ ...value, choice })} />
      {value.choice === "custom" ? (
        <Field
          label={unit === "mi" ? t("calc.common.customMi") : t("calc.common.customKm")}
          hint={t("calc.common.customHint")}
          error={customError}
          value={value.custom}
          onChange={(event) => onChange({ ...value, custom: event.target.value })}
          inputMode="decimal"
          autoComplete="off"
          numeric
        />
      ) : null}
    </div>
  );
}

// --- czas, tempo, liczby ------------------------------------------------------------


/** Sekundy z pola czasu; null = puste lub błędne. */
export const clockValue = (text: string) => parseClock(text);

/** Tempo w s/km z pola tempa w danej jednostce. */
export function paceValue(text: string, unit: DistanceUnit): number | null {
  const s = parseClock(text);
  return s === null ? null : paceToPerKm(s, unit);
}

/** Pole czasu: przykład jako podpowiedź w polu (bez opisu pod spodem); format wyjaśnia komunikat błędu. */
export function TimeField({ label = t("calc.common.time"), value, onChange, hint }: {
  label?: string;
  value: string;
  onChange: (text: string) => void;
  hint?: string;
}) {
  return (
    <CalcField
      label={label}
      value={value}
      onChange={onChange}
      hint={hint}
      placeholder={t("calc.common.timePlaceholder")}
      error={t("calc.common.errors.time")}
      valid={clockValue(value) !== null}
    />
  );
}

export function PaceField({ value, onChange, unit }: { value: string; onChange: (text: string) => void; unit: DistanceUnit }) {
  return (
    <CalcField
      label={unit === "mi" ? t("calc.common.paceMi") : t("calc.common.paceKm")}
      value={value}
      onChange={onChange}
      placeholder={t("calc.common.pacePlaceholder")}
      error={t("calc.common.errors.pace")}
      valid={paceValue(value, unit) !== null}
    />
  );
}

/** Układ kalkulatora: pola po lewej, wynik po prawej (na wąskim ekranie pod spodem). */
export function CalcLayout({ inputs, result }: { inputs: ReactNode; result: ReactNode }) {
  return (
    <div className="grid gap-4 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] md:gap-6">
      <div className="flex flex-col gap-3">{inputs}</div>
      <ResultPeek>
        <div aria-live="polite" className="flex min-w-0 flex-col gap-3 border-t border-line pt-4 md:border-t-0 md:border-l md:pt-0 md:pl-6">
          {result}
        </div>
      </ResultPeek>
    </div>
  );
}
