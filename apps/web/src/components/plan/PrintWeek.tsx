import { weekDates } from "@wydolni/core/calendar";
import { formatKm } from "@wydolni/core/plan-week";
import { catalogCodeFromId, planDayHeadline, planDayKm, planDayOwnText, type PlanDayRow } from "@wydolni/data/plan";
import { t } from "@wydolni/ui-tokens/i18n";
import { dayMonth, durationLabel, dayPaceText, weekdayLong } from "./format";
import { isRaceDay } from "./PlanDayCard";

/** Arkusz do druku (A4): tydzień planu jako tabela dzień / trening / dystans / tempo. Na ekranie ukryty (`.print-sheet`). */
export function PrintWeek({
  from,
  to,
  rows,
  t10k,
  raceNames,
}: {
  from: string;
  to: string;
  rows: PlanDayRow[];
  t10k: number | null;
  raceNames: Record<string, string>;
}) {
  const dates = weekDates(from);
  return (
    <section className="print-sheet" aria-hidden="true">
      <h2 className="mb-3 text-xl font-bold">{t("plan.week.printTitle", { from: dayMonth(from), to: dayMonth(to) })}</h2>
      <table className="w-full border-collapse text-md">
        <thead>
          <tr>
            {(["printDay", "printWorkout", "printKm", "printPace", "printNote"] as const).map((k) => (
              <th key={k} scope="col" className="border border-black px-2 py-1 text-left font-semibold">
                {t(`plan.week.${k}`)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {dates.map((date) => {
            const day = rows.filter((r) => r.day === date && r.status !== "skipped");
            if (day.length === 0) {
              return (
                <tr key={date}>
                  <th scope="row" className="border border-black px-2 py-2 text-left font-semibold">
                    {weekdayLong(date)} {dayMonth(date)}
                  </th>
                  <td colSpan={3} className="border border-black px-2 py-2">
                    {t("plan.week.rest")}
                  </td>
                  <td className="w-1/4 border border-black px-2 py-2" />
                </tr>
              );
            }
            return day.map((r, i) => {
              const code = catalogCodeFromId(r.catalog_unit_id);
              const head = planDayHeadline(r, r.race_id ? raceNames[r.race_id] : undefined);
              const km = planDayKm(r);
              return (
                <tr key={r.id}>
                  {i === 0 ? (
                    <th scope="row" rowSpan={day.length} className="border border-black px-2 py-2 text-left font-semibold">
                      {weekdayLong(date)} {dayMonth(date)}
                    </th>
                  ) : null}
                  <td className="border border-black px-2 py-2">
                    {isRaceDay(r) ? `${t("plan.day.race")}: ${head.text}` : [code, head.catalog?.name ?? head.text].filter(Boolean).join(" — ")}
                    {planDayOwnText(r) ? <span className="block whitespace-pre-line text-sm">{planDayOwnText(r)}</span> : null}
                  </td>
                  <td className="border border-black px-2 py-2 font-numeric">
                    {km > 0 ? `${formatKm(km)} km` : r.planned_duration_s ? durationLabel(r.planned_duration_s) : "—"}
                  </td>
                  <td className="border border-black px-2 py-2 font-numeric">{(isRaceDay(r) ? null : dayPaceText(r.intensity, code, t10k)) ?? "—"}</td>
                  <td className="w-1/4 border border-black px-2 py-2" />
                </tr>
              );
            });
          })}
        </tbody>
      </table>
      <p className="mt-3 text-sm">{t("plan.week.printFooter")}</p>
    </section>
  );
}
