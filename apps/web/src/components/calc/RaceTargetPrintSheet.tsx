import { formatDistance } from "@wydolni/core/calculators";
import type { RaceTargetRow } from "@wydolni/core/race-targets";
import { tc } from "@wydolni/ui-tokens/i18n/content";

/** Arkusz A4 „tempo pod cel”: średnie tempo i dwie tabele międzyczasów obok siebie. Na ekranie ukryty (`.print-sheet`). */
export function RaceTargetPrintSheet({
  title,
  stepKm,
  averagePace,
  even,
  negative,
}: {
  title: string;
  stepKm: number;
  averagePace: string;
  even: readonly RaceTargetRow[];
  negative: readonly RaceTargetRow[];
}) {
  const tables = [
    { caption: tc("calc.targets.tableEven", { step: stepKm }), rows: even },
    { caption: tc("calc.targets.tableNegative"), rows: negative },
  ];
  return (
    <section className="print-sheet" aria-hidden="true">
      <h2 className="text-xl font-bold">{title}</h2>
      <p className="mb-3 mt-1">
        {tc("calc.targets.avgPace")}: <strong>{averagePace} {tc("calc.targets.paceUnit")}</strong>
      </p>
      <div className="grid grid-cols-2 gap-6">
        {tables.map((tb) => (
          <table key={tb.caption} className="w-full border-collapse text-[11pt]">
            <caption className="pb-1 text-left font-semibold">{tb.caption}</caption>
            <thead>
              <tr>
                {(["colKm", "colElapsed", "colPace"] as const).map((k) => (
                  <th key={k} scope="col" className="border border-black px-2 py-0.5 text-left font-semibold">
                    {tc(`calc.targets.${k}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {tb.rows.map((r) => (
                <tr key={r.distanceKm}>
                  <th scope="row" className="border border-black px-2 py-0.5 text-left font-semibold">
                    {r.isFinish
                      ? tc("calc.targets.finishLabel", { km: formatDistance(r.distanceKm, 2) })
                      : tc("calc.targets.kmLabel", { km: r.distanceKm })}
                  </th>
                  <td className="border border-black px-2 py-0.5 tabular-nums">{r.elapsed}</td>
                  <td className="border border-black px-2 py-0.5 tabular-nums">{r.pace} {tc("calc.targets.paceUnit")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ))}
      </div>
      <p className="mt-3 text-[10pt]">{tc("calc.paceTable.printFooter")}</p>
    </section>
  );
}
