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
