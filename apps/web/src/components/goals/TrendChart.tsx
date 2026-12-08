"use client";

import type { Domain } from "@wydolni/ui-tokens";
import { useState, type KeyboardEvent, type PointerEvent } from "react";
import { t } from "@wydolni/ui-tokens/i18n";
import { shortDate } from "@/components/plan/format";
import { nextChartIndex } from "@/lib/chart-keys";
import { trendChartLabel, trendChartRows } from "./chart-label";
import { EmptyState } from "@/components/ui/EmptyState";

// Wykres dzienny jak w dzienniku: cicha siatka (3 linie), na osiach tylko pierwsza i ostatnia wartość,
// seria główna w `accent`, porównawcza w `muted`. Odczyt w punkcie po najechaniu albo strzałkami.
// Liczby przychodzą policzone z @wydolni/core — tu tylko skala rysunku.

const W = 1000;
const H = 100;

export type SeriesStyle = "line" | "dots" | "bars" | "step";

export interface ChartSeries {
  label: string;
  values: (number | null)[];
  tone: "accent" | "muted";
  style: SeriesStyle;
}

type Props = {
  title: string;
  days: string[];
  series: ChartSeries[];
  format: (v: number) => string;
  /** oś od zera (kroki, kalorie) */
  zeroBased?: boolean;
  /** stała skala (np. nastrój 1–5) */
  domain?: readonly [number, number];
  /** kolor obszaru dla serii głównej (waga — body, kalorie — food, ruch — move, sen i regeneracja — rest) */
  hue?: Domain;
};

const HUE: Record<Domain, string> = { move: "var(--move)", food: "var(--food)", body: "var(--body)", rest: "var(--rest)" };

export function TrendChart({ title, days, series, format, zeroBased, domain, hue = "move" }: Props) {
  const color = (tone: ChartSeries["tone"]) => (tone === "accent" ? HUE[hue] : "var(--muted)");
  const [hover, setHover] = useState<number | null>(null);
  const all = series.flatMap((s) => s.values.filter((v): v is number => v !== null));
  if (all.length === 0 || days.length < 2) {
    return (
      <figure className="flex flex-col gap-1">
        <figcaption className="text-sm font-semibold text-ink">{title}</figcaption>
        <EmptyState icon="trends" text={t("goals.trends.noData")} />
      </figure>
    );
  }
  let min = domain ? domain[0] : zeroBased ? 0 : Math.min(...all);
  let max = domain ? domain[1] : Math.max(...all);
  if (!domain) {
    const pad = Math.max((max - min) * 0.1, max === min ? Math.abs(max) * 0.05 || 1 : 0);
    if (!zeroBased) min -= pad;
    max += pad;
  }

  const step = W / (days.length - 1);
  const x = (i: number) => i * step;
  const y = (v: number) => H - ((v - min) / (max - min)) * H;

  function path(values: (number | null)[], stepped: boolean): string {
    let d = "";
    let pen = false;
    values.forEach((v, i) => {
      if (v === null) {
        pen = false;
        return;
      }
      if (pen && stepped) d += `H${x(i).toFixed(1)}`;
      d += `${pen ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`;
      pen = true;
    });
    return d;
  }

  function onMove(event: PointerEvent<HTMLDivElement>) {
    const plot = event.currentTarget.querySelector("[data-plot]") ?? event.currentTarget;
    const rect = plot.getBoundingClientRect();
    const f = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
    setHover(Math.round(f * (days.length - 1)));
  }

  function onKey(event: KeyboardEvent<HTMLDivElement>) {
    const next = nextChartIndex(event.key, hover, days.length);
    if (next === undefined) return;
    setHover(next);
    event.preventDefault();
  }

  const barWidth = Math.max(2, step * 0.6);

  return (
    <figure className="flex flex-col gap-2">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <figcaption className="text-sm font-semibold text-ink">{title}</figcaption>
        <p className="min-h-5 font-numeric text-sm text-muted" aria-live="polite">
          {hover !== null ? (
            <>
              <span className="font-semibold text-ink">{shortDate(days[hover]!)}</span>
              {series.map((s) => {
                const v = s.values[hover];
                return v === null || v === undefined ? null : (
                  <span key={s.label}>
                    {" · "}
                    {s.label} <span className="font-semibold text-ink">{format(v)}</span>
                  </span>
                );
              })}
            </>
          ) : null}
        </p>
      </div>
      <div
        role="img"
        tabIndex={0}
        aria-label={trendChartLabel(title, series[0]?.values ?? [], format)}
        onPointerMove={onMove}
        onPointerDown={onMove}
        onPointerLeave={() => setHover(null)}
        onKeyDown={onKey}
        onBlur={() => setHover(null)}
        className="grid touch-pan-y grid-cols-[4.5rem_1fr] gap-x-2 gap-y-1 rounded-control outline-offset-4"
      >
        <div className="flex flex-col justify-between py-0.5 text-right font-numeric text-sm leading-none text-muted" aria-hidden="true">
          <span>{format(max)}</span>
          <span>{format(min)}</span>
        </div>
        <div className="relative" data-plot>
          <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="block h-24 w-full overflow-visible sm:h-28" aria-hidden="true">
            {[0, H / 2, H].map((ly) => (
              <line key={ly} x1={0} x2={W} y1={ly} y2={ly} stroke="var(--line)" strokeWidth={1} vectorEffect="non-scaling-stroke" />
            ))}
            {series.map((s) =>
              s.style === "bars" ? (
                <g key={s.label} fill={color(s.tone)}>
                  {s.values.map((v, i) =>
                    v === null ? null : <rect key={i} x={x(i) - barWidth / 2} y={y(v)} width={barWidth} height={Math.max(0, H - y(v))} />,
                  )}
                </g>
              ) : s.style === "dots" ? (
                <g key={s.label} stroke={color(s.tone)} strokeWidth={5} strokeLinecap="round">
                  {s.values.map((v, i) =>
                    v === null ? null : <line key={i} x1={x(i)} x2={x(i) + 0.01} y1={y(v)} y2={y(v)} vectorEffect="non-scaling-stroke" />,
                  )}
                </g>
              ) : (
                <path
                  key={s.label}
                  d={path(s.values, s.style === "step")}
                  fill="none"
                  stroke={color(s.tone)}
                  strokeWidth={s.tone === "accent" ? 2.5 : 2}
                  strokeDasharray={s.style === "step" ? "6 4" : undefined}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  vectorEffect="non-scaling-stroke"
                />
              ),
            )}
            {hover !== null ? (
              <line x1={x(hover)} x2={x(hover)} y1={0} y2={H} stroke="var(--ink)" strokeWidth={1} vectorEffect="non-scaling-stroke" />
            ) : null}
          </svg>
        </div>
        <div />
        <div className="flex justify-between font-numeric text-sm text-muted" aria-hidden="true">
          <span>{shortDate(days[0]!)}</span>
          <span>{shortDate(days[days.length - 1]!)}</span>
        </div>
      </div>
      {series.length > 1 ? (
        <ul className="flex flex-wrap gap-x-4 gap-y-1 pl-[5rem] text-sm text-muted">
          {series.map((s) => (
            <li key={s.label} className="flex items-center gap-2">
              <svg width="18" height="8" aria-hidden="true">
                <line
                  x1="1"
                  x2="17"
                  y1="4"
                  y2="4"
                  stroke={color(s.tone)}
                  strokeWidth={s.style === "dots" ? 5 : 2.5}
                  strokeLinecap="round"
                  strokeDasharray={s.style === "step" ? "5 3" : s.style === "dots" ? "0.1 7" : undefined}
                />
              </svg>
              {s.label}
            </li>
          ))}
        </ul>
      ) : null}
      {/* Wartości dla czytnika ekranu — poza `role="img"`, bo jego dzieci są dla czytnika niewidoczne. */}
      <ul className="sr-only" aria-label={t("goals.trends.chartData", { metric: title })}>
        {trendChartRows(days, series, format, shortDate).map((row) => (
          <li key={row}>{row}</li>
        ))}
      </ul>
    </figure>
  );
}
