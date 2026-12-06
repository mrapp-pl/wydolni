"use client";

// Drobne elementy formularzy modułów żywienia i butów (wspólne komponenty UI zostają nietknięte).

import { useId, useSyncExternalStore, type ComponentProps, type ReactNode } from "react";
import { localDay } from "@wydolni/core/local-day";
import { SegmentedRadio } from "@/components/ui/SegmentedRadio";

const CHECK_EVERY_MS = 30_000;

/** Wakes subscribers when the tab returns, the window gets focus or on a slow timer (midnight passes while the tab is open). */
function subscribeToDayChange(onChange: () => void): () => void {
  const onVisible = () => {
    if (document.visibilityState === "visible") onChange();
  };
  document.addEventListener("visibilitychange", onVisible);
  window.addEventListener("focus", onChange);
  window.addEventListener("pageshow", onChange);
  const timer = window.setInterval(onChange, CHECK_EVERY_MS);
  return () => {
    document.removeEventListener("visibilitychange", onVisible);
    window.removeEventListener("focus", onChange);
    window.removeEventListener("pageshow", onChange);
    window.clearInterval(timer);
  };
}

/**
 * Dzisiejsza data w Europe/Warsaw; na serwerze null (data zależy od chwili otwarcia strony).
 * Odświeża się po północy (powrót do karty, fokus, timer); snapshot to napis, więc bez zmiany daty nie ma renderu.
 */
export function useToday(): string | null {
  return useSyncExternalStore(subscribeToDayChange, () => localDay(), () => null);
}

type SelectProps = ComponentProps<"select"> & { label: string; hint?: string; error?: string };

export function Select({ label, hint, error, className, children, ...props }: SelectProps) {
  const id = useId();
  const describedBy = [hint && !error ? `${id}-hint` : null, error ? `${id}-error` : null].filter(Boolean).join(" ") || undefined;
  return (
    <div className={["flex flex-col gap-1", className].filter(Boolean).join(" ")}>
      <label htmlFor={id} className="text-sm font-medium text-ink">
        {label}
      </label>
      <select
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={[
          "min-h-10 pointer-coarse:min-h-11 w-full rounded-control border bg-surface px-3 text-md text-ink",
          "focus-visible:border-accent focus-visible:outline-offset-0",
          error ? "border-bad" : "border-line",
        ].join(" ")}
        {...props}
      >
        {children}
      </select>
      {hint && !error ? (
        <p id={`${id}-hint`} className="text-sm text-muted">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={`${id}-error`} role="alert" className="text-sm text-bad">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export const Segmented = SegmentedRadio;

/** Nagłówek sekcji w karcie. */
export function SectionTitle({ children, id }: { children: ReactNode; id?: string }) {
  return (
    <h2 id={id} className="text-md font-semibold text-ink">
      {children}
    </h2>
  );
}

/** Mały przycisk ikonowy/tekstowy w listach (min. 44 px wysokości). */
export function SmallButton({ className, type = "button", ...props }: ComponentProps<"button">) {
  return (
    <button
      type={type}
      className={[
        "inline-flex min-h-10 pointer-coarse:min-h-11 min-w-11 items-center justify-center rounded-control px-2 text-sm font-medium text-muted hover:bg-lane hover:text-ink",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
      {...props}
    />
  );
}

/** Ikona usuwania (x) dla przycisków w listach. */
export function RemoveIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" aria-hidden="true">
      <path d="M6 6l12 12M18 6 6 18" />
    </svg>
  );
}

/** Przycisk „usuń” w rogu miniatury zdjęcia: 28 px na myszce, pełne 44 px na ekranie dotykowym. */
export function RemoveThumbButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="absolute -top-2 -right-2 flex size-7 items-center justify-center rounded-pill border border-line bg-surface text-muted hover:text-ink pointer-coarse:size-11 pointer-coarse:-top-3 pointer-coarse:-right-3"
    >
      <RemoveIcon />
    </button>
  );
}

/** Ikona edycji (ołówek) dla przycisków w listach. */
export function EditIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4" />
    </svg>
  );
}

/** Gwiazdka ulubionych: pełna = ulubiony (stan ogłasza też aria-pressed przycisku). */
export function StarIcon({ filled }: { filled: boolean }) {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill={filled ? "currentColor" : "none"} stroke="currentColor" strokeWidth={1.75} strokeLinejoin="round" aria-hidden="true">
      <path d="m12 3.5 2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z" />
    </svg>
  );
}

/** Liczba kcal, która nigdy nie łamie się na dwie linie (jednostka mniejszą czcionką). */
export function Kcal({ value, className }: { value: string; className?: string }) {
  return (
    <span className={["font-numeric whitespace-nowrap", className].filter(Boolean).join(" ")}>
      {value}
      <span className="text-sm font-medium text-muted">{"\u00a0kcal"}</span>
    </span>
  );
}
