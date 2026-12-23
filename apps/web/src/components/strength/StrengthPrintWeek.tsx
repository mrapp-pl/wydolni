"use client";

import type { StrengthPrescription } from "@wydolni/core/strength";
import { formatAccessoryLine } from "@wydolni/core/strength-accessory";
import type { LoadedSession } from "@wydolni/data/strength";
import { t } from "@wydolni/ui-tokens/i18n";
import { Button } from "@/components/ui/Button";

/** Opens the browser print dialog; the sheet below (`.print-sheet`) is the only thing printed. */
export function StrengthPrintButton({ label }: { label: string }) {
  return <Button variant="secondary" size="sm" onClick={() => window.print()}>{label}</Button>;
}

/** One line of video/comment text for paper: the link is printed as text, nothing is clickable on paper. */
function noteText(rx: StrengthPrescription): string {
  return [rx.coachComment.trim(), rx.videoUrl.trim()].filter((x) => x !== "").join(" · ");
}

function accessoryLine(rx: StrengthPrescription): string {
  return formatAccessoryLine({ exercise: rx.exercise, sets: rx.sets, repsText: rx.repsText, note: rx.coachComment.trim() });
}

/**
 * A4 sheet for one week of a strength program: every session as a table with the coach's raw notation, an empty
 * "used load" column for handwriting, then the accessory list. Hidden on screen (`.print-sheet`), plain CSS, no dependency.
 */
export function StrengthPrintWeek({
  title, week, sessions, accessory,
}: {
  title: string;
  week: number;
  sessions: readonly LoadedSession[];
  accessory: LoadedSession | null;
}) {
  const heads = ["colExercise", "colSets", "colReps", "colRir", "colTempo", "colRest", "colLoad"] as const;
  return (
    <section className="print-sheet strength-print" aria-hidden="true">
      <h2 className="mb-3 text-xl font-bold">{t("strength.print.title", { program: title, n: week })}</h2>
      {sessions.map(({ session, items }) => (
        <div key={session.id} className="mb-4">
          <h3 className="mb-1 text-lg font-semibold">{t("strength.print.session", { label: session.label })}{session.plannedOn ? ` · ${session.plannedOn}` : ""}</h3>
          {items.length === 0 ? (
            <p className="text-sm">{t("strength.print.empty")}</p>
          ) : (
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr>
                  {heads.map((k) => <th key={k} scope="col" className="border border-black px-1.5 py-1 text-left font-semibold">{t(`strength.coach.${k}`)}</th>)}
                  <th scope="col" className="border border-black px-1.5 py-1 text-left font-semibold">{t("strength.print.colLoadUsed")}</th>
                  <th scope="col" className="border border-black px-1.5 py-1 text-left font-semibold">{t("strength.coach.colComment")}</th>
                </tr>
              </thead>
              <tbody>
                {items.map(({ prescription: rx }) => (
                  <tr key={rx.id}>
                    <th scope="row" className="border border-black px-1.5 py-1.5 text-left font-semibold">
                      {rx.exercise}{rx.optional ? ` (${t("strength.print.optional")})` : ""}
                    </th>
                    <td className="border border-black px-1.5 py-1.5 font-numeric">{rx.sets ?? ""}</td>
                    <td className="border border-black px-1.5 py-1.5 font-numeric">{rx.repsText}</td>
                    <td className="border border-black px-1.5 py-1.5 font-numeric">{rx.rir}</td>
                    <td className="border border-black px-1.5 py-1.5 font-numeric">{rx.tempo}</td>
                    <td className="border border-black px-1.5 py-1.5 font-numeric">{rx.restText}</td>
                    <td className="border border-black px-1.5 py-1.5 font-numeric">{rx.loadText}</td>
                    <td className="w-20 border border-black px-1.5 py-1.5" />
                    <td className="break-all border border-black px-1.5 py-1.5">{noteText(rx)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      ))}
      {accessory && accessory.items.length > 0 ? (
        <div className="mb-3">
          <h3 className="mb-1 text-lg font-semibold">{t("strength.print.accessory")}</h3>
          <ul className="list-disc pl-5 text-sm">
            {accessory.items.map(({ prescription: rx }) => <li key={rx.id}>{accessoryLine(rx)}</li>)}
          </ul>
        </div>
      ) : null}
      <p className="text-sm">{t("strength.print.footer")}</p>
    </section>
  );
}
