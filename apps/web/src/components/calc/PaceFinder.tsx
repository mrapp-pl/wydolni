"use client";

import { useId, useState, type FormEvent } from "react";
import { parseClock } from "@wydolni/core/calculators";
import { nearestPaceIndex } from "@wydolni/core/pace-table";
import { paceRowId } from "./pace-row-id";

export interface PaceFinderRow {
  paceSecPerKm: number;
  pace: string;
  time: string;
}

export interface PaceFinderLabels {
  label: string;
  placeholder: string;
  button: string;
  error: string;
  outOfRange: string;
  /** zawiera {pace} i {time} */
  summary: string;
}

// Bez `Field` i `fields-base`: oba ciągną słownik `pl` do paczki klienta (budżet JS stron tabel).
const inputClass = "min-h-11 rounded-control border bg-surface px-3 text-md text-ink font-numeric placeholder:text-muted focus-visible:border-accent focus-visible:outline-offset-0";

/**
 * „Znajdź swoje tempo”: wpisz tempo (m:ss albo 5,5), a najbliższy wiersz tabeli dostaje `aria-current`
 * i przewija się do widoku. Wynik ogłasza jedno zdanie w regionie status; bez JavaScriptu tabela działa jak dotąd.
 */
export function PaceFinder({ rows, labels }: { rows: readonly PaceFinderRow[]; labels: PaceFinderLabels }) {
  const id = useId();
  const [value, setValue] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | undefined>(undefined);

  const clearCurrent = () => {
    for (const el of document.querySelectorAll('[aria-current="true"][id^="pace-row-"]')) el.removeAttribute("aria-current");
  };

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    clearCurrent();
    const sec = parseClock(value);
    if (sec === null) {
      setMessage(null);
      setError(labels.error);
      return;
    }
    const index = nearestPaceIndex(rows.map((r) => r.paceSecPerKm), sec);
    const row = index === null ? undefined : rows[index];
    if (!row) {
      setMessage(null);
      setError(labels.outOfRange);
      return;
    }
    setError(undefined);
    setMessage(labels.summary.replace("{pace}", row.pace).replace("{time}", row.time));
    const el = document.getElementById(paceRowId(row.paceSecPerKm));
    if (el) {
      el.setAttribute("aria-current", "true");
      el.scrollIntoView({ block: "center" });
    }
  };

  return (
    <form onSubmit={onSubmit} className="mb-3 flex flex-col gap-2" noValidate>
      <div className="flex flex-wrap items-end gap-2">
        <div className="flex min-w-40 flex-col gap-1">
          <label htmlFor={id} className="text-sm font-medium text-ink">
            {labels.label}
          </label>
          <input
            id={id}
            value={value}
            onChange={(event) => setValue(event.target.value)}
            inputMode="decimal"
            placeholder={labels.placeholder}
            autoComplete="off"
            spellCheck={false}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? `${id}-error` : undefined}
            className={`${inputClass} ${error ? "border-bad" : "border-line"}`}
          />
          {error ? (
            <p id={`${id}-error`} role="alert" className="text-sm text-bad">
              {error}
            </p>
          ) : null}
        </div>
        <button type="submit" className="min-h-11 rounded-control bg-ink px-4 text-sm font-semibold text-bg">
          {labels.button}
        </button>
      </div>
      {message ? (
        <p role="status" className="text-sm text-ink">
          {message}
        </p>
      ) : null}
    </form>
  );
}
