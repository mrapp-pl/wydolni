import type { ReactNode } from "react";
import { foodRing } from "@wydolni/core/day-status";
import type { DaySessionMark, NutritionCalendarCell } from "@wydolni/core/nutrition-calendar";
import { Icon, type IconName } from "@/components/ui/Icon";

// Marks of one calendar day, shared by the month cells, the week rows and the legend. All of them are decoration
// (`aria-hidden`): the words live in the label of the cell. Shape carries every state, colour never does it alone.

/** Eaten against the day target around the day number. Neutral when nothing is logged, dotted when there is no target. */
export function FoodRingMark({ cell, size, children }: { cell: Pick<NutritionCalendarCell, "logged" | "ratio">; size: number; children?: ReactNode }) {
  const ring = foodRing(cell);
  const stroke = 3;
  const r = (size - stroke) / 2;
  const around = 2 * Math.PI * r;
  const circle = { cx: size / 2, cy: size / 2, r, fill: "none", strokeWidth: stroke } as const;
  return (
    <span aria-hidden="true" className="relative inline-flex shrink-0 items-center justify-center" style={{ width: size, height: size }} data-ring={ring.state}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="absolute inset-0 -rotate-90">
        <circle {...circle} className={ring.state === "share" ? "stroke-food/22" : ring.state === "empty" ? "stroke-line" : "stroke-muted"} strokeDasharray={ring.state === "noTarget" ? "2 6" : undefined} />
        {ring.state === "share" && ring.fraction > 0 ? <circle {...circle} className="stroke-food" strokeDasharray={`${around * ring.fraction} ${around}`} /> : null}
      </svg>
      <span className="relative">{children}</span>
    </span>
  );
}

const KIND_ICON: Record<DaySessionMark["kind"], IconName> = { run: "run", strength: "strength", other: "steps" };

/** One kind of training: a filled disc when done, only the outline while it is (or was) in the plan. */
export function SessionMark({ kind, done }: { kind: DaySessionMark["kind"]; done: boolean }) {
  return (
    <span
      aria-hidden="true"
      data-session={`${kind}-${done ? "done" : "planned"}`}
      className={["inline-flex size-4 shrink-0 items-center justify-center rounded-pill border", done ? "border-move bg-move text-bg" : "border-line-strong text-muted"].join(" ")}
    >
      <Icon name={KIND_ICON[kind]} size={11} strokeWidth={2.25} />
    </span>
  );
}

/** Training of the day; on a race day the flag stands for the run, so the row never grows. */
export function SessionMarks({ cell }: { cell: Pick<NutritionCalendarCell, "sessions" | "races"> }) {
  const race = cell.races.length > 0;
  return (
    <span aria-hidden="true" className="flex h-4 items-center justify-center gap-0.5">
      {race ? <span className="leading-none text-move">⚑</span> : null}
      {(cell.sessions ?? [])
        .filter((s) => !(race && s.kind === "run"))
        .map((s) => (
          <SessionMark key={s.kind} kind={s.kind} done={s.state === "done"} />
        ))}
    </span>
  );
}

/** Weight and sleep: filled = saved, outline = no entry. */
export function BodyDots({ cell }: { cell: Pick<NutritionCalendarCell, "weightKg" | "sleepLogged"> }) {
  return (
    <span aria-hidden="true" className="flex h-2 items-center gap-1">
      {[cell.weightKg !== null, cell.sleepLogged].map((filled, i) => (
        <span key={i} className={["inline-block size-1.5 rounded-pill border border-muted", filled ? "bg-muted" : "bg-transparent"].join(" ")} />
      ))}
    </span>
  );
}
