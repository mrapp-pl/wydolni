import { t } from "@wydolni/ui-tokens/i18n";

/**
 * Opis wykresu trendu dla czytnika ekranu: pierwsza i ostatnia wartość serii głównej,
 * najmniejsza, największa i liczba pomiarów. Bez pomiarów — sam tytuł.
 */
export function trendChartLabel(title: string, values: readonly (number | null)[], format: (v: number) => string): string {
  const present = values.filter((v): v is number => v !== null);
  if (present.length === 0) return title;
  return t("goals.trends.chartLabelRange", {
    metric: title,
    first: format(present[0]!),
    last: format(present[present.length - 1]!),
    min: format(Math.min(...present)),
    max: format(Math.max(...present)),
    count: String(present.length),
  });
}

/**
 * Pełny opis wykresu z kilkoma seriami: opis serii głównej (jak `trendChartLabel`), potem zakres każdej kolejnej
 * serii, która ma pomiary. Seria bez pomiarów jest pomijana.
 */
export function trendChartFullLabel(
  title: string,
  series: readonly { label: string; values: readonly (number | null)[] }[],
  format: (v: number) => string,
): string {
  const [main, ...others] = series;
  const parts = [trendChartLabel(title, main?.values ?? [], format)];
  for (const s of others) {
    const present = s.values.filter((v): v is number => v !== null && Number.isFinite(v));
    if (present.length === 0) continue;
    parts.push(
      t("goals.trends.chartLabelOther", {
        series: s.label,
        first: format(present[0]!),
        last: format(present[present.length - 1]!),
        min: format(Math.min(...present)),
        max: format(Math.max(...present)),
      }),
    );
  }
  return parts.join(". ");
}

/**
 * Dane wykresu dla czytnika ekranu, jeden wiersz na dzień z choć jedną wartością: „data: seria wartość; seria wartość”.
 * Dni bez żadnej wartości są pomijane. Pełne wartości trafiają do ukrytej listy, a etykieta wykresu zostaje krótka.
 */
export function trendChartRows(
  days: readonly string[],
  series: readonly { label: string; values: readonly (number | null)[] }[],
  format: (v: number) => string,
  dateLabel: (day: string) => string,
): string[] {
  const rows: string[] = [];
  days.forEach((day, i) => {
    const parts: string[] = [];
    for (const s of series) {
      const v = s.values[i];
      if (v !== null && v !== undefined && Number.isFinite(v)) parts.push(`${s.label} ${format(v)}`);
    }
    if (parts.length > 0) rows.push(`${dateLabel(day)}: ${parts.join("; ")}`);
  });
  return rows;
}
