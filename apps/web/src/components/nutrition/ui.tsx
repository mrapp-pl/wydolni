"use client";

// Drobne elementy formularzy modułów żywienia i butów (wspólne komponenty UI zostają nietknięte).

import { useId, useSyncExternalStore, type ComponentProps, type ReactNode } from "react";
import { localDay } from "@wydolni/core/local-day";
import { Icon } from "@/components/ui/Icon";

const noop = () => () => {};

/** Dzisiejsza data w Europe/Warsaw; na serwerze null (data zależy od chwili otwarcia strony). */
export function useToday(): string | null {
  return useSyncExternalStore(noop, () => localDay(), () => null);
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

type SegmentedProps<T extends string> = {
  label: string;
  options: readonly { value: T; label: string }[];
  value: T | null;
  onChange: (value: T) => void;
};

/** Wybór jednej z kilku opcji (przyciski radiowe w jednym rzędzie; zawijają się na wąskim ekranie). */
export function Segmented<T extends string>({ label, options, value, onChange }: SegmentedProps<T>) {
  const name = useId();
  return (
    <fieldset className="flex flex-col gap-1">
      <legend className="mb-1 text-sm font-medium text-ink">{label}</legend>
      <div className="flex w-fit max-w-full flex-wrap gap-0.5 rounded-card bg-lane p-0.5">
        {options.map((o) => {
          const checked = o.value === value;
          return (
            <label
              key={o.value}
              className={[
                "flex min-h-8 cursor-pointer items-center rounded-pill px-2.5 text-sm min-[400px]:px-3 pointer-coarse:min-h-11",
                "has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent",
                checked ? "bg-ink font-semibold text-bg" : "font-medium text-muted hover:text-ink",
              ].join(" ")}
            >
              <input type="radio" name={name} value={o.value} checked={checked} onChange={() => onChange(o.value)} className="sr-only" />
              {o.label}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

type Tone = "accent" | "ok" | "warn" | "bad" | "food" | "body" | "move";

// „accent” i „ok” w żywieniu to kolor obszaru (pomarańcz); stan „w normie” mówi tekst obok paska.
const barTone: Record<Tone, string> = { accent: "bg-food", ok: "bg-food", food: "bg-food", body: "bg-body", move: "bg-move", warn: "bg-warn", bad: "bg-bad" };

/** Pasek postępu (0…1, nadwyżka obcięta do pełnego paska). */
export function ProgressBar({ value, tone = "accent", label }: { value: number; tone?: Tone; label: string }) {
  const pct = Math.max(0, Math.min(1, value)) * 100;
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(Math.max(0, value) * 100)}
      className="h-2 w-full overflow-hidden rounded-pill bg-lane"
    >
      <div className={["h-full rounded-pill", barTone[tone]].join(" ")} style={{ width: `${pct}%` }} />
    </div>
  );
}

type NoticeTone = "info" | "ok" | "warn" | "bad";

// Informacja jest neutralna (nie zielona): zieleń marki znaczy „akcja” albo „w porządku”, nie „przeczytaj”.
// Ikona przy każdym tonie — kolor nigdy nie jest jedynym sygnałem.
const noticeTone: Record<NoticeTone, { box: string; icon: string; name: "info" | "check" | "alert" }> = {
  info: { box: "border-line bg-zebra", icon: "text-muted", name: "info" },
  ok: { box: "border-ok/30 bg-ok-soft", icon: "text-ok", name: "check" },
  warn: { box: "border-warn/30 bg-warn-soft", icon: "text-warn", name: "alert" },
  bad: { box: "border-bad/30 bg-bad-soft", icon: "text-bad", name: "alert" },
};

/** Komunikat w ramce (informacje, ostrzeżenia, flagi). */
export function Notice({ tone = "info", children, role }: { tone?: NoticeTone; children: ReactNode; role?: "status" | "alert" }) {
  const s = noticeTone[tone];
  return (
    <div role={role} className={["flex gap-2 rounded-control border px-3 py-2 text-md text-ink", s.box].join(" ")}>
      <Icon name={s.name} size={20} className={["mt-0.5 shrink-0", s.icon].join(" ")} />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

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
