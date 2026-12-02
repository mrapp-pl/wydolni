import { formatDecimal } from "@wydolni/core/calculators";
import type { PaceTableRow } from "@wydolni/core/pace-table";
import { tc } from "@wydolni/ui-tokens/i18n/content";

/** Arkusz A4 tabeli tempa: dwie kolumny tabeli obok siebie, żeby ~50 wierszy mieściło się na jednej kartce. Na ekranie ukryty (`.print-sheet`). */
export function PaceTablePrintSheet({ title, rows }: { title: string; rows: readonly PaceTableRow[] }) {
  const half = Math.ceil(rows.length / 2);
  const columns = [rows.slice(0, half), rows.slice(half)];
  return (
    <section className="print-sheet" aria-hidden="true">
      <h2 className="mb-3 text-xl font-bold">{title}</h2>
      <div className="grid grid-cols-2 gap-6">
        {columns.map((col, i) => (
          <table key={i} className="w-full border-collapse text-[11pt]">
            <thead>
              <tr>
                <th scope="col" className="border border-black px-2 py-0.5 text-left font-semibold">{tc("calc.paceTable.colPace")}</th>
                <th scope="col" className="border border-black px-2 py-0.5 text-left font-semibold">{tc("calc.paceTable.colTime")}</th>
                <th scope="col" className="border border-black px-2 py-0.5 text-left font-semibold">{tc("calc.paceTable.colSpeed")}</th>
              </tr>
            </thead>
            <tbody>
              {col.map((r) => (
                <tr key={r.paceSecPerKm}>
                  <td className="border border-black px-2 py-0.5 font-semibold tabular-nums">{r.pace}</td>
                  <td className="border border-black px-2 py-0.5 tabular-nums">{r.time}</td>
                  <td className="border border-black px-2 py-0.5 tabular-nums">{formatDecimal(r.speedKmh, 1)}</td>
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
