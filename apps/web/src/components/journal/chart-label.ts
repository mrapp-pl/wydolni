import type { ChartPoint } from "@wydolni/core/activity-analysis";

export interface ChartLabelPanel {
  key: "pace" | "hr" | "ele";
  label: string;
  format: (v: number) => string;
}

/**
 * Opis wykresu przebiegu dla czytnika ekranu: dla każdego panelu zakres wartości z zapisu
 * (np. „Tętno: od 120 do 171 ud./min”). Tylko wartości skończone; panel bez danych jest pomijany.
 */
export function activityChartLabel(title: string, points: ChartPoint[], panels: ChartLabelPanel[]): string {
  const parts: string[] = [];
  for (const panel of panels) {
    const values = points.map((p) => p[panel.key]).filter((v): v is number => v !== null && Number.isFinite(v));
    if (values.length === 0) continue;
    parts.push(`${panel.label}: ${panel.format(Math.min(...values))} – ${panel.format(Math.max(...values))}`);
  }
  return parts.length > 0 ? `${title}. ${parts.join("; ")}.` : title;
}

/**
 * Dane wykresu przebiegu dla czytnika ekranu: jeden wiersz na każdy pełny kilometr (najbliższy punkt zapisu),
 * z wartościami paneli, które mają tam dane. Zapis ma tysiące punktów — czytnik dostaje przegląd, nie surowy strumień.
 */
export function activityChartRows(
  points: readonly ChartPoint[],
  panels: readonly ChartLabelPanel[],
  kmLabel: (km: number) => string,
): string[] {
  const rows: string[] = [];
  const maxKm = points[points.length - 1]?.km ?? 0;
  let i = 0;
  for (let km = 1; km <= Math.floor(maxKm); km++) {
    while (i < points.length - 1 && points[i]!.km < km) i++;
    const p = points[i]!;
    const parts: string[] = [];
    for (const panel of panels) {
      const v = p[panel.key];
      if (v !== null && Number.isFinite(v)) parts.push(`${panel.label} ${panel.format(v)}`);
    }
    if (parts.length > 0) rows.push(`${kmLabel(km)}: ${parts.join("; ")}`);
  }
  return rows;
}
