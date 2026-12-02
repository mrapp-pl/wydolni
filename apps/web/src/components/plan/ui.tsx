import { useId, type ComponentProps, type ReactNode } from "react";
import { t } from "@wydolni/ui-tokens/i18n";
import { Button } from "../ui/Button";

// Drobne elementy modułu planu (wspólne komponenty UI zostają nietknięte).

type SelectProps = ComponentProps<"select"> & { label: string; hint?: string; error?: string };

export function Select({ label, hint, error, className, children, ...props }: SelectProps) {
  const id = useId();
  const describedBy = [error ? `${id}-error` : null, hint ? `${id}-hint` : null].filter(Boolean).join(" ") || undefined;
  return (
    <div className={["flex flex-col gap-1", className].filter(Boolean).join(" ")}>
      <label htmlFor={id} className="text-sm font-medium text-ink">
        {label}
      </label>
      <select
        id={id}
        aria-describedby={describedBy}
        aria-invalid={error ? true : undefined}
        className={[
          "min-h-10 pointer-coarse:min-h-11 w-full rounded-control border bg-surface px-3 text-md text-ink focus-visible:border-accent focus-visible:outline-offset-0",
          error ? "border-bad" : "border-line-strong",
        ].join(" ")}
        {...props}
      >
        {children}
      </select>
      {hint ? (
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

type Tone = "neutral" | "accent" | "ok" | "warn" | "bad";

const tones: Record<Tone, string> = {
  neutral: "bg-lane text-ink",
  accent: "bg-accent-soft text-accent",
  ok: "bg-ok-soft text-ok",
  warn: "bg-warn-soft text-warn",
  bad: "bg-bad-soft text-bad",
};

export function Badge({ tone = "neutral", children, className }: { tone?: Tone; children: ReactNode; className?: string }) {
  return (
    <span
      className={["inline-flex items-center rounded-pill px-2 py-0.5 text-sm font-semibold whitespace-nowrap", tones[tone], className]
        .filter(Boolean)
        .join(" ")}
    >
      {children}
    </span>
  );
}

export { Segmented } from "./Segmented";

export function Checkbox({ label, error, ...props }: ComponentProps<"input"> & { label: string; error?: string }) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="flex min-h-10 pointer-coarse:min-h-11 items-center gap-3 text-md text-ink">
        <input
          id={id}
          type="checkbox"
          className="size-5 accent-[var(--accent)]"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          {...props}
        />
        {label}
      </label>
      {error ? (
        <p id={`${id}-error`} role="alert" className="text-sm text-bad">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export function Notice({
  tone = "warn",
  title,
  announce = true,
  children,
}: {
  tone?: "warn" | "ok" | "info";
  title?: string;
  /** false, gdy komunikat leży już w nadrzędnym regionie aria-live (bez podwójnego ogłaszania). */
  announce?: boolean;
  children: ReactNode;
}) {
  // „info” neutralne (nie zielone) — zieleń marki to akcja albo „w porządku”, nie zwykła informacja.
  const cls = tone === "warn" ? "border-warn bg-warn-soft" : tone === "ok" ? "border-ok bg-ok-soft" : "border-muted bg-zebra";
  return (
    <div role={announce && tone === "warn" ? "status" : undefined} className={`flex flex-col gap-1 rounded-control border-l-4 px-4 py-3 text-md text-ink ${cls}`}>
      {title ? <p className="font-semibold">{title}</p> : null}
      {children}
    </div>
  );
}

export function Stat({ label, value, sub }: { label: string; value: ReactNode; sub?: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <span className="text-xs font-medium text-muted">{label}</span>
      <span className="text-xl font-semibold text-ink">{value}</span>
      {sub ? <span className="text-sm text-muted">{sub}</span> : null}
    </div>
  );
}

export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 className="text-md font-semibold text-ink">{children}</h2>
      {action}
    </div>
  );
}

/** Stan ładowania ekranu; po błędzie wczytania — komunikat i „Spróbuj ponownie” zamiast wiecznego „Wczytywanie…”. */
export function Loading({ text, error = false, onRetry }: { text: string; error?: boolean; onRetry?: () => void }) {
  if (error) {
    return (
      <div role="alert" className="flex flex-col items-start gap-3 py-4">
        <Notice title={t("common.loadError")}>
          <p>{t("common.loadErrorHint")}</p>
        </Notice>
        {onRetry ? (
          <Button variant="secondary" onClick={onRetry}>
            {t("common.retry")}
          </Button>
        ) : null}
      </div>
    );
  }
  return (
    <p role="status" className="py-8 text-center text-md text-muted">
      {text}
    </p>
  );
}
