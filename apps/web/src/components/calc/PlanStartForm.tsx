"use client";

import Link from "next/link";
import { useState } from "react";
import { todayLocal } from "@wydolni/core/calendar";
import { planStartsForRace, type PlanLength } from "@wydolni/core/plan-start";
import { fieldClass } from "./field-class";

/** Texts come from the server page (guide copy is server-only content); `resultLine` has {weeks} and {date}. */
export interface PlanStartLabels {
  raceDate: string;
  raceDateHint: string;
  dateError: string;
  resultLine: string;
  fits: string;
  tooLate: string;
  /** distance names by plan slug: "5-km", "10-km", "polmaraton", "maraton" */
  names: Record<string, string>;
}

const fmtDate = (iso: string): string =>
  new Intl.DateTimeFormat("pl-PL", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${iso}T12:00:00Z`));

/** Race date -> first Monday of each example plan length. Dates are local (Europe/Warsaw); the maths lives in core. */
export function PlanStartForm({ labels, plans }: { labels: PlanStartLabels; plans: readonly PlanLength[] }) {
  const [race, setRace] = useState("");
  const rows = race ? planStartsForRace(race, todayLocal(), plans) : null;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex max-w-xs flex-col gap-1">
        <label htmlFor="plan-weeks-race" className="text-sm font-medium text-ink">{labels.raceDate}</label>
        <input id="plan-weeks-race" type="date" value={race} onChange={(e) => setRace(e.target.value)} className={fieldClass} aria-describedby="plan-weeks-hint" />
        <p id="plan-weeks-hint" className="text-sm text-muted">{labels.raceDateHint}</p>
      </div>
      <div aria-live="polite">
        {race && !rows ? (
          <p role="alert" className="text-md text-ink">{labels.dateError}</p>
        ) : rows ? (
          <ul className="flex flex-col gap-2">
            {rows.map((r) => (
              <li key={r.slug} className="text-md text-ink">
                <Link href={`/plany/${r.slug}`} className="inline-flex min-h-11 items-center font-semibold text-accent underline">
                  {labels.names[r.slug] ?? r.slug}
                </Link>{" "}
                {labels.resultLine.replace("{weeks}", String(r.weeks)).replace("{date}", fmtDate(r.firstMonday))}{" "}
                <span className="text-muted">{r.fits ? labels.fits : labels.tooLate}</span>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </div>
  );
}
