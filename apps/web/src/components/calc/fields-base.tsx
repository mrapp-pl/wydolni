"use client";

import { useId, useState, type ReactNode } from "react";
import { parseDecimal } from "@wydolni/core/calculators";
import { Field } from "@/components/ui/Field";

// Pola kalkulatorów bez tekstów ze słownika — import stąd nie ciągnie `pl` do paczki (#1347). fields.tsx je re-eksportuje.

/** Jedna klasa dla ręcznych pól kalkulatorów: 44 px wysokości (cel dotyku) i token `rounded-control`. */
export { fieldClass } from "./field-class";

export type Option<T extends string> = { value: T; label: string };

/** Lista rozwijana w stylu pola tekstowego. */
export function SelectField<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: Option<T>[];
  onChange: (value: T) => void;
}) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-medium text-ink">
        {label}
      </label>
      <select
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value as T)}
        className="min-h-10 pointer-coarse:min-h-11 w-full rounded-control border border-line-strong bg-surface px-3 text-md text-ink focus-visible:border-accent focus-visible:outline-offset-0"
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
}

export function numberValue(text: string, min = 0, max = Number.POSITIVE_INFINITY): number | null {
  const n = parseDecimal(text);
  return n !== null && n > min && n <= max ? n : null;
}

const filled = (text: string) => text.trim() !== "";

type TextFieldProps = {
  label: string;
  value: string;
  onChange: (text: string) => void;
  hint?: string;
  /** komunikat pokazywany, gdy pole nie jest puste, a wartość jest błędna */
  error: string;
  valid: boolean;
  placeholder?: string;
  inputMode?: "decimal" | "numeric" | "text";
  /** Ostatnie pole formularza: klawisz Enter na telefonie pokazuje „Gotowe” zamiast „Dalej”. */
  last?: boolean;
};

/** Pole liczbowe/czasowe: błąd dopiero, gdy coś wpisano (pusty stan bez czerwieni). */
export function CalcField({ label, value, onChange, hint, error, valid, placeholder, inputMode = "text", last }: TextFieldProps) {
  // Błąd (role=alert) dopiero po opuszczeniu pola — w trakcie pisania „1:4” czytnik nie przerywa po każdym znaku.
  const [touched, setTouched] = useState(false);
  return (
    <Field
      label={label}
      hint={hint}
      error={touched && filled(value) && !valid ? error : undefined}
      value={value}
      placeholder={placeholder}
      onChange={(event) => onChange(event.target.value)}
      onBlur={() => setTouched(true)}
      inputMode={inputMode}
      enterKeyHint={last ? "done" : "next"}
      autoComplete="off"
      spellCheck={false}
      numeric
    />
  );
}

/**
 * Jedno krótkie zdanie dla czytnika ekranu po zmianie wyniku (zamiast czytania całej karty/tabeli).
 * Region jest zawsze w DOM z niepustym tekstem — zmiana tekstu jest ogłaszana grzecznie (polite).
 */
export function LiveAnnounce({ children }: { children: ReactNode }) {
  return <p role="status" className="sr-only">{children}</p>;
}

