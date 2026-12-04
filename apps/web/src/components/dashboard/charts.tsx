"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Domain } from "@wydolni/ui-tokens";
import { Icon, type IconName } from "@/components/ui/Icon";

// Znaki pulpitu: pierścień postępu, kolumny tygodnia, ikona obszaru. Kolor obszaru niosą tylko znaki —
// liczby i podpisy są w `ink`/`muted` (kolor nigdy nie jest jedynym nośnikiem: obok zawsze ikona i nazwa).
// Klasy wypisane wprost, bo Tailwind nie widzi nazw sklejanych w locie.

const FILL: Record<Domain, string> = { move: "bg-move", food: "bg-food", body: "bg-body", rest: "bg-rest" };
// Tor = ten sam kolor w 22% (widoczny na białej karcie i na ciemnej; tokeny `…Soft` są na tła, nie na tory).
const TRACK: Record<Domain, string> = { move: "bg-move/22", food: "bg-food/22", body: "bg-body/22", rest: "bg-rest/22" };
const STROKE: Record<Domain, string> = { move: "stroke-move", food: "stroke-food", body: "stroke-body", rest: "stroke-rest" };
const STROKE_TRACK: Record<Domain, string> = {
  move: "stroke-move/22",
  food: "stroke-food/22",
  body: "stroke-body/22",
  rest: "stroke-rest/22",
};

const clamp01 = (value: number) => (Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 0);

/** Ikona obszaru na pełnym kolorze — stały znak rozpoznawczy kafla. */
export function DomainIcon({ domain, icon }: { domain: Domain; icon: IconName }) {
  return (
    <span className={`flex size-7 shrink-0 items-center justify-center rounded-control text-on-accent ${FILL[domain]}`}>
      <Icon name={icon} size={16} strokeWidth={2} />
    </span>
  );
}

/** Pierścień postępu 0–1. Tor to jaśniejszy stopień tego samego koloru; `label` czyta czytnik ekranu. */
export function Ring({
  domain,
  fraction,
  label,
  size = 44,
  stroke = 5,
  children,
}: {
  domain: Domain;
  fraction: number;
  label: string;
  size?: number;
  stroke?: number;
  children?: ReactNode;
}) {
  const value = clamp01(fraction);
  const r = (size - stroke) / 2;
  const circumference = 2 * Math.PI * r;
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }} role="img" aria-label={label}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} className={STROKE_TRACK[domain]} />
        {value > 0 ? (
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={`${circumference * value} ${circumference}`}
            className={STROKE[domain]}
          />
        ) : null}
      </svg>
      {children ? (
        <span className="absolute inset-0 flex items-center justify-center text-xs font-semibold text-ink" aria-hidden="true">
          {children}
        </span>
      ) : null}
    </div>
  );
}

/** Cienki pasek postępu w kolorze obszaru. */
export function Meter({ domain, fraction, label }: { domain: Domain; fraction: number; label: string }) {
  const pct = Math.round(clamp01(fraction) * 100);
  return (
    <div
      className={`h-2 w-full overflow-hidden rounded-pill ${TRACK[domain]}`}
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={pct}
      aria-label={label}
    >
      <div className={`h-full rounded-pill ${FILL[domain]}`} style={{ width: `${pct}%` }} />
    </div>
  );
}

export interface ColumnDatum {
  key: string;
  /** krótki podpis pod kolumną (np. „pon.”) */
  label: string;
  /** wartość zrobiona; null = brak zapisu */
  value: number | null;
  /** wartość planowana (tor za kolumną); null = bez planu */
  planned?: number | null;
  /** wyróżnienie dzisiejszej kolumny */
  current?: boolean;
  /** pełny opis kolumny: dymek po najechaniu i etykieta dla czytnika */
  tip: string;
}

/**
 * Kolumny dnia po dniu: zrobione (pełny kolor) na tle planu (tor). Kolumna ma najwyżej 20 px, zaokrąglony
 * tylko koniec z danymi i wspólną linię bazową. Każda kolumna ma dymek (mysz i klawiatura).
 * `target` rysuje cienką linię celu z podpisem po prawej.
 */
export function Columns({
  domain,
  columns,
  target,
  targetLabel,
  height = 88,
}: {
  domain: Domain;
  columns: ColumnDatum[];
  target?: number | null;
  targetLabel?: string;
  height?: number;
}) {
  const max = Math.max(1e-9, target ?? 0, ...columns.map((c) => Math.max(c.value ?? 0, c.planned ?? 0)));
  const px = (v: number) => Math.round((Math.max(0, v) / max) * height);
  // Dotyk: dymek z hover nie istnieje, więc dotknięta kolumna pokazuje opis w stałym wierszu pod wykresem.
  const [selected, setSelected] = useState<string | null>(null);
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (selected === null) return;
    const close = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setSelected(null);
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [selected]);
  const selectedTip = columns.find((c) => c.key === selected)?.tip ?? "";
  return (
    <div ref={root} className="flex flex-col gap-1">
      <div className="relative">
        {target && target > 0 ? (
          <div className="pointer-events-none absolute inset-x-0 flex items-end justify-end border-t border-muted/40" style={{ bottom: px(target) }}>
            {targetLabel ? <span className="-translate-y-full pb-0.5 text-xs text-muted">{targetLabel}</span> : null}
          </div>
        ) : null}
        <ul className="grid border-b border-line" style={{ gridTemplateColumns: `repeat(${columns.length}, minmax(0, 1fr))`, height }}>
          {columns.map((c) => (
            <li key={c.key} className="relative flex">
              <button
                type="button"
                aria-pressed={selected === c.key}
                aria-label={c.tip}
                className="group relative flex flex-1 items-end justify-center rounded-[4px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                onClick={() => setSelected((cur) => (cur === c.key ? null : c.key))}
                onKeyDown={(e) => {
                  if (e.key === "Escape") setSelected(null);
                }}
              >
              <span aria-hidden="true" className="relative block w-full max-w-5" style={{ height }}>
                {c.planned && c.planned > 0 ? (
                  <span className={`absolute inset-x-0 bottom-0 rounded-t-[4px] ${TRACK[domain]}`} style={{ height: Math.max(3, px(c.planned)) }} />
                ) : null}
                {c.value && c.value > 0 ? (
                  <span className={`absolute inset-x-0 bottom-0 rounded-t-[4px] ${FILL[domain]}`} style={{ height: Math.max(3, px(c.value)) }} />
                ) : null}
              </span>
              <span
                aria-hidden="true"
                className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-1 hidden -translate-x-1/2 rounded-control bg-ink px-2 py-1 text-xs font-medium whitespace-nowrap text-bg group-hover:block group-focus-visible:block"
              >
                {c.tip}
              </span>
              </button>
            </li>
          ))}
        </ul>
      </div>
      <ul className="grid" style={{ gridTemplateColumns: `repeat(${columns.length}, minmax(0, 1fr))` }} aria-hidden="true">
        {columns.map((c) => (
          <li key={c.key} className={["text-center text-xs", c.current ? "font-semibold text-ink" : "text-muted"].join(" ")}>
            {c.label}
          </li>
        ))}
      </ul>
      {/* stała wysokość — wybór kolumny nie przesuwa układu; wiersz może zawinąć się do dwóch linii */}
      <p role="status" className="min-h-8 text-xs leading-4 font-medium text-ink">
        {selectedTip}
      </p>
    </div>
  );
}

/** Legenda dwóch znaków (zrobione / plan) — tylko gdy na wykresie są oba. */
export function ColumnsLegend({ domain, done, planned }: { domain: Domain; done: string; planned: string }) {
  return (
    <p className="flex items-center gap-3 text-xs text-muted">
      <span className="flex items-center gap-1.5">
        <span className={`size-2.5 rounded-[3px] ${FILL[domain]}`} />
        {done}
      </span>
      <span className="flex items-center gap-1.5">
        <span className={`size-2.5 rounded-[3px] ${TRACK[domain]}`} />
        {planned}
      </span>
    </p>
  );
}
