"use client";

import { useState, type KeyboardEvent, type PointerEvent } from "react";
import { EmptyState } from "@/components/ui/EmptyState";
import type { ChartPoint } from "@wydolni/core/activity-analysis";
import { t } from "@wydolni/ui-tokens/i18n";
import { activityChartLabel, activityChartRows } from "./chart-label";
import { formatDecimal, formatKm, rate } from "./format";
import { nextChartIndex } from "@/lib/chart-keys";

// Wykres przebiegu: trzy małe panele (tempo, tętno, wysokość) na wspólnej osi dystansu — każdy ma własną skalę,
// bez dwóch osi Y na jednym wykresie. Siatka cicha (3 linie), etykiety tylko pierwsza i ostatnia wartość osi.
// Najechanie (albo strzałki na klawiaturze) pokazuje wartości w punkcie na wszystkich panelach naraz.

const W = 1000;
const H = 100;

type PanelKey = "pace" | "hr" | "ele";

interface Panel {
  key: PanelKey;
  label: string;
  /** dolna i górna granica skali */
  min: number;
  max: number;
  /** tempo: szybciej = wyżej */
  invert: boolean;
  area: boolean;
  format: (v: number) => string;
}

function quantile(sorted: number[], q: number): number {
  return sorted[Math.min(sorted.length - 1, Math.max(0, Math.round(q * (sorted.length - 1))))]!;
}

function buildPanel(points: ChartPoint[], key: PanelKey, sport: string): Panel | null {
  const values = points.map((p) => p[key]).filter((v): v is number => v !== null && Number.isFinite(v));
  if (values.length < 2) return null;
  const sorted = [...values].sort((a, b) => a - b);
  // Tempo: obcinamy skrajne 3% (postoje, zakręty), inaczej jedna sekunda marszu spłaszcza cały wykres.
  let min = key === "pace" ? quantile(sorted, 0.03) : sorted[0]!;
  let max = key === "pace" ? quantile(sorted, 0.97) : sorted[sorted.length - 1]!;
  const pad = Math.max((max - min) * 0.1, key === "ele" ? 5 : key === "hr" ? 3 : 5);
  min -= pad;
  max += pad;
  const paceAs = (v: number) => rate({ sport, duration_s: v, distance_m: 1000 });
  const labels: Record<PanelKey, string> = {
    pace: paceAs(sorted[0]!)?.label ?? t("journal.detail.chartPace"),
    hr: t("journal.detail.chartHr"),
    ele: t("journal.detail.chartEle"),
  };
  const formats: Record<PanelKey, (v: number) => string> = {
    pace: (v) => paceAs(v)?.text ?? "",
    hr: (v) => `${Math.round(v)} ${t("journal.unitSuffix.bpm")}`,
    ele: (v) => `${Math.round(v)} ${t("journal.unitSuffix.meter")}`,
  };
  return { key, label: labels[key], min, max, invert: key === "pace", area: key === "ele", format: formats[key] };
}

function yOf(panel: Panel, v: number): number {
  const f = (Math.min(Math.max(v, panel.min), panel.max) - panel.min) / (panel.max - panel.min);
  return panel.invert ? f * H : H - f * H;
}

function linePath(points: ChartPoint[], panel: Panel, maxKm: number): string {
  let d = "";
  let pen = false;
  for (const p of points) {
    const v = p[panel.key];
    if (v === null) {
      pen = false;
      continue;
    }
    const x = (p.km / maxKm) * W;
    d += `${pen ? "L" : "M"}${x.toFixed(1)},${yOf(panel, v).toFixed(1)}`;
    pen = true;
  }
  return d;
}

function areaPath(points: ChartPoint[], panel: Panel, maxKm: number): string {
  const valid = points.filter((p) => p[panel.key] !== null);
  if (valid.length < 2) return "";
  const line = valid.map((p, i) => `${i ? "L" : "M"}${((p.km / maxKm) * W).toFixed(1)},${yOf(panel, p[panel.key]!).toFixed(1)}`);
  const lastX = ((valid[valid.length - 1]!.km / maxKm) * W).toFixed(1);
  const firstX = ((valid[0]!.km / maxKm) * W).toFixed(1);
  return `${line.join("")}L${lastX},${H}L${firstX},${H}Z`;
}

export function ActivityChart({ points, sport = "run" }: { points: ChartPoint[]; sport?: string }) {
  const [hover, setHover] = useState<number | null>(null);
  const maxKm = points[points.length - 1]?.km ?? 0;
  const panels = (["pace", "hr", "ele"] as const).map((k) => buildPanel(points, k, sport)).filter((p): p is Panel => p !== null);
  if (!panels.length || maxKm <= 0) return <EmptyState icon="trends" text={t("journal.detail.chartEmpty")} />;

  const indexAt = (km: number) => {
    let lo = 0;
    let hi = points.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (points[mid]!.km < km) lo = mid + 1;
      else hi = mid;
    }
    return lo;
  };

  function onMove(event: PointerEvent<HTMLDivElement>) {
    // Szerokość obszaru wykresu (bez kolumny etykiet osi Y).
    const plot = event.currentTarget.querySelector("[data-plot]") ?? event.currentTarget;
    const rect = plot.getBoundingClientRect();
    const f = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
    setHover(indexAt(f * maxKm));
  }

  function onKey(event: KeyboardEvent<HTMLDivElement>) {
    const next = nextChartIndex(event.key, hover, points.length, Math.round(points.length / 50));
    if (next === undefined) return;
    setHover(next);
    event.preventDefault();
  }

  const hp = hover !== null ? points[hover] : undefined;
  const hx = hp ? (hp.km / maxKm) * W : 0;

  return (
    <div className="flex flex-col gap-3">
      {/* Odczyt w punkcie (zamiast pływającego dymka — czytelny także na telefonie). */}
      <p className="min-h-6 font-numeric text-sm text-muted" aria-live="polite">
        {hp ? (
          <>
            <span className="font-semibold text-ink">{formatKm(hp.km * 1000)} km</span>
            {panels.map((panel) => {
              const v = hp[panel.key];
              return v === null ? null : (
                <span key={panel.key}>
                  {" · "}
                  {panel.label} <span className="font-semibold text-ink">{panel.format(v)}</span>
                </span>
              );
            })}
          </>
        ) : (
          t("journal.detail.chartHint")
        )}
      </p>
      <div
        role="img"
        tabIndex={0}
        aria-label={activityChartLabel(t("journal.detail.chart"), points, panels)}
        onPointerMove={onMove}
        onPointerDown={onMove}
        onPointerLeave={() => setHover(null)}
        onKeyDown={onKey}
        onBlur={() => setHover(null)}
        className="flex touch-pan-y flex-col gap-4 rounded-control outline-offset-4"
      >
        {panels.map((panel) => (
          <div key={panel.key} className="flex flex-col gap-1">
            <span className="text-sm font-semibold text-ink">{panel.label}</span>
            <div className="grid grid-cols-[4.75rem_1fr] gap-2">
              {/* Etykiety osi Y: tylko górna i dolna wartość skali. */}
              <div className="flex flex-col justify-between py-0.5 text-right font-numeric text-sm leading-none text-muted" aria-hidden="true">
                <span>{panel.format(panel.invert ? panel.min : panel.max)}</span>
                <span>{panel.format(panel.invert ? panel.max : panel.min)}</span>
              </div>
              <div className="relative" data-plot>
                <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="block h-20 w-full overflow-visible sm:h-24" aria-hidden="true">
                  {[0, H / 2, H].map((y) => (
                    <line key={y} x1={0} x2={W} y1={y} y2={y} stroke="var(--line)" strokeWidth={1} vectorEffect="non-scaling-stroke" />
                  ))}
                  {panel.area ? <path d={areaPath(points, panel, maxKm)} fill="var(--accent-soft)" stroke="none" /> : null}
                  <path
                    d={linePath(points, panel, maxKm)}
                    fill="none"
                    stroke="var(--accent)"
                    strokeWidth={2}
                    strokeLinejoin="round"
                    strokeLinecap="round"
                    vectorEffect="non-scaling-stroke"
                  />
                  {hp ? <line x1={hx} x2={hx} y1={0} y2={H} stroke="var(--ink)" strokeWidth={1} vectorEffect="non-scaling-stroke" /> : null}
                </svg>
                {hp && hp[panel.key] !== null ? (
                  <span
                    className="pointer-events-none absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-pill border-2 border-surface bg-accent"
                    style={{ left: `${(hx / W) * 100}%`, top: `${(yOf(panel, hp[panel.key]!) / H) * 100}%` }}
                  />
                ) : null}
              </div>
            </div>
          </div>
        ))}
        <div className="ml-[5.25rem] flex justify-between font-numeric text-sm text-muted" aria-hidden="true">
          <span>0</span>
          <span>{t("journal.detail.chartAxisEnd", { km: formatDecimal(maxKm, 1) })}</span>
        </div>
      </div>
      {/* Wartości co kilometr dla czytnika ekranu — poza `role="img"`. */}
      <ul className="sr-only" aria-label={t("journal.detail.chartData")}>
        {activityChartRows(points, panels, (km) => t("journal.detail.chartAxisEnd", { km: String(km) })).map((row) => (
          <li key={row}>{row}</li>
        ))}
      </ul>
    </div>
  );
}
