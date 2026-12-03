import { formatKm } from "@wydolni/core/plan-week";

type MonthBarsProps = {
  monthlyKm: readonly number[];
  max: number;
  monthName: (month: number) => string;
  monthShort: (month: number) => string;
  /** km z tych samych miesięcy rok wcześniej (kreska nad słupkiem); null = bez porównania */
  previousMonthlyKm?: readonly number[] | null;
  /** podpis porównania, np. „2025” (nagłówek kolumny i legenda) */
  previousLabel?: string;
  /** opis legendy kreski */
  legend?: string;
  /** podpis zwijanego „Pokaż liczby”; gdy podany, tabela z km jest widoczna po rozwinięciu (dotyk), inaczej tylko dla czytnika */
  numbersLabel?: string;
  /** dostępna nazwa pierwszej kolumny tabeli (miesiąc) */
  monthColumnLabel?: string;
};

/**
 * Słupki kilometrów miesiąc po miesiącu. Graficzny wykres jest ukryty przed czytnikiem ekranu (aria-hidden) —
 * pełne dane niesie tabela dla czytników; atrybut title nie działa z klawiatury ani dotykiem, więc nie jest jedynym nośnikiem liczb.
 * Najlepszy miesiąc ma podpis z liczbą km; kreska pokazuje ten sam miesiąc rok wcześniej.
 */
export function MonthBars({ monthlyKm, max, monthName, monthShort, previousMonthlyKm = null, previousLabel = "", legend, numbersLabel, monthColumnLabel = "" }: MonthBarsProps) {
  const scale = Math.max(max, ...(previousMonthlyKm ?? []), 1);
  const best = monthlyKm.reduce((b, km, i) => (km > monthlyKm[b]! ? i : b), 0);
  const pct = (km: number) => `${(Math.max(0, km) / scale) * 100}%`;
  const numbers = (
        <table className={numbersLabel ? "w-full text-left" : undefined}>
          {previousMonthlyKm ? (
            <thead>
              <tr>
                <th scope="col"><span className="sr-only">{monthColumnLabel}</span></th>
                <th scope="col">km</th>
                <th scope="col">{previousLabel}</th>
              </tr>
            </thead>
          ) : null}
          <tbody>
            {monthlyKm.map((km, i) => (
              <tr key={i}>
                <th scope="row">{monthName(i + 1)}</th>
                <td>{formatKm(km)} km</td>
                {previousMonthlyKm ? <td>{formatKm(previousMonthlyKm[i] ?? 0)} km</td> : null}
              </tr>
            ))}
          </tbody>
        </table>
  );
  return (
    <>
      <ol aria-hidden="true" className="grid grid-cols-12 items-end gap-1" style={{ height: "9rem" }}>
        {monthlyKm.map((km, i) => {
          const prev = previousMonthlyKm?.[i] ?? 0;
          return (
            <li key={i} className="flex h-full flex-col items-center justify-end gap-1" title={`${monthName(i + 1)}: ${formatKm(km)} km`}>
              <span className="relative flex w-full flex-1 items-end">
                {km > 0 && i === best ? (
                  <span className="absolute left-1/2 -translate-x-1/2 text-xs font-semibold whitespace-nowrap text-ink" style={{ bottom: `calc(${pct(km)} + 0.125rem)` }}>
                    {formatKm(km, 0)}
                  </span>
                ) : null}
                <span className={["w-full rounded-t-sm", km > 0 ? "bg-move" : "bg-lane"].join(" ")} style={{ height: `max(3px, ${pct(km)})` }} />
                {prev > 0 ? <span className="absolute inset-x-[-1px] border-t-2 border-ink" style={{ bottom: pct(prev) }} /> : null}
              </span>
              <span className="text-xs text-muted">{monthShort(i + 1)}</span>
            </li>
          );
        })}
      </ol>
      {previousMonthlyKm && legend ? (
        <p className="flex items-center gap-2 text-xs text-muted" aria-hidden="true">
          <span className="inline-block w-4 border-t-2 border-ink" />
          {legend}
        </p>
      ) : null}
      {numbersLabel ? (
        <details className="text-sm">
          <summary className="min-h-11 cursor-pointer py-2 font-medium text-ink">{numbersLabel}</summary>
          {numbers}
        </details>
      ) : (
        // sr-only na kontenerze, nie na tabeli — tabela z sr-only potrafi poszerzyć stronę na telefonie
        <div className="sr-only">{numbers}</div>
      )}
    </>
  );
}
