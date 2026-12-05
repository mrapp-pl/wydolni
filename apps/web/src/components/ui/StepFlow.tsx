import type { ReactNode } from "react";

/**
 * Onboarding / first-run frame: one question at a time (app direction §5.6). Server component — the parent owns
 * the current step and the buttons (one primary button per screen, so the action area is a slot).
 *   - the step indicator is a text ("2 / 4") plus a row of marks, so progress is never colour alone;
 *   - `progressLabel` is the full text alternative ("Krok 2 z 4");
 *   - the question is the only heading (`h2`), the helper line sits under it.
 */
export function StepFlow({
  step,
  total,
  progressLabel,
  title,
  hint,
  children,
  actions,
}: {
  /** 1-based current step. */
  step: number;
  total: number;
  progressLabel: string;
  title: string;
  hint?: string;
  children?: ReactNode;
  actions?: ReactNode;
}) {
  const current = Math.min(total, Math.max(1, step));
  return (
    <section className="flex flex-col gap-5 rounded-card border border-line bg-surface p-5">
      <div className="flex items-center gap-3">
        <p className="text-xs font-semibold tabular-nums text-muted" role="img" aria-label={progressLabel}>
          {current} / {total}
        </p>
        <ol className="flex flex-1 gap-1.5" aria-hidden="true">
          {Array.from({ length: total }, (_, i) => (
            <li key={i} data-step-mark={i + 1 <= current ? "done" : "todo"} className={`h-1.5 flex-1 rounded-pill ${i + 1 <= current ? "bg-accent" : "bg-lane"}`} />
          ))}
        </ol>
      </div>
      <div className="flex flex-col gap-1.5">
        <h2 className="text-xl font-bold leading-tight text-ink">{title}</h2>
        {hint ? <p className="text-sm text-muted">{hint}</p> : null}
      </div>
      {children}
      {actions ? <div className="flex flex-wrap items-center justify-between gap-2">{actions}</div> : null}
    </section>
  );
}
