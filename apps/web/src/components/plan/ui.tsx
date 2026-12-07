import { Notice } from "@/components/ui/Notice";
import { useId, type ComponentProps, type ReactNode } from "react";
import { t } from "@wydolni/ui-tokens/i18n";
import { Button } from "../ui/Button";
import { PanelSkeleton, type PanelSkeletonVariant } from "../ui/Skeleton";
import { Caption } from "@/components/ui/Caption";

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

export { Badge } from "@/components/ui/Badge";
export { SectionTitle } from "@/components/ui/SectionTitle";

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

export function Stat({ label, value, sub }: { label: string; value: ReactNode; sub?: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <Caption>{label}</Caption>
      <span className="text-xl font-semibold text-ink">{value}</span>
      {sub ? <span className="text-sm text-muted">{sub}</span> : null}
    </div>
  );
}

/** Stan ładowania ekranu; po błędzie wczytania — komunikat i „Spróbuj ponownie” zamiast wiecznego „Wczytywanie…”. */
/** Loading text, or a layout-shaped skeleton (`skeleton`) while the data arrives; a retry button after an error. */
export function Loading({
  text,
  error = false,
  onRetry,
  skeleton,
}: {
  text: string;
  error?: boolean;
  onRetry?: () => void;
  skeleton?: PanelSkeletonVariant;
}) {
  if (error) {
    return (
      <div role="alert" className="flex flex-col items-start gap-3 py-4">
        <Notice title={t("common.loadError")} tone="warn">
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
  if (skeleton) return <PanelSkeleton variant={skeleton} bare />;
  return (
    <p role="status" className="py-8 text-center text-md text-muted">
      {text}
    </p>
  );
}
