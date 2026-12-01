import type { GoalIssue } from "@wydolni/core/goals";
import type { Domain } from "@wydolni/ui-tokens";
import { t } from "@wydolni/ui-tokens/i18n";
import { StorageNote } from "@/components/auth/StorageNote";
import { dayMonth } from "@/components/plan/format";
import { Icon } from "@/components/ui/Icon";

/** „2 listopada 2026” (rok tylko, gdy inny niż `today`). */
export function dateLong(day: string, today?: string): string {
  return today && today.slice(0, 4) === day.slice(0, 4) ? dayMonth(day) : `${dayMonth(day)} ${day.slice(0, 4)}`;
}

const BAR: Record<Domain, { fill: string; track: string }> = {
  move: { fill: "bg-move", track: "bg-move/22" },
  food: { fill: "bg-food", track: "bg-food/22" },
  body: { fill: "bg-body", track: "bg-body/22" },
  rest: { fill: "bg-rest", track: "bg-rest/22" },
};

/** Pasek postępu 0–1 w kolorze obszaru (tor = ten sam kolor w 22%); wartość zawsze stoi obok jako tekst. */
export function ProgressBar({ fraction, label, domain = "move" }: { fraction: number; label: string; domain?: Domain }) {
  const pct = Math.round(Math.min(1, Math.max(0, fraction)) * 100);
  return (
    <div
      className={`h-2 w-full overflow-hidden rounded-pill ${BAR[domain].track}`}
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={pct}
      aria-label={label}
    >
      <div className={`h-full rounded-pill ${BAR[domain].fill}`} style={{ width: `${pct}%` }} />
    </div>
  );
}

/** Ostrzeżenia i blokady z core (zawsze z ikoną — kolor nie jest jedynym sygnałem). */
export function IssueList({ issues }: { issues: GoalIssue[] }) {
  if (issues.length === 0) return null;
  return (
    <ul className="flex flex-col gap-2">
      {issues.map((issue) => (
        <li
          key={issue.code}
          role={issue.severity === "block" ? "alert" : "status"}
          className={[
            "flex gap-2 rounded-control border-l-4 px-3 py-2 text-md text-ink",
            issue.severity === "block" ? "border-bad bg-bad-soft" : "border-warn bg-warn-soft",
          ].join(" ")}
        >
          <Icon name="alert" size={20} className={issue.severity === "block" ? "mt-0.5 shrink-0 text-bad" : "mt-0.5 shrink-0 text-warn"} />
          <span>{issue.message}</span>
        </li>
      ))}
    </ul>
  );
}

/** Zastrzeżenie i zdanie wsparcia na dole ekranów celów. TODO(F2-2): zamienić na HealthDisclaimer, gdy będzie na main. */
export function GoalsFootnote() {
  return (
    <div className="flex flex-col gap-1 text-sm text-muted">
      <p>{t("goals.disclaimer")}</p>
      <p>{t("goals.support")}</p>
      <StorageNote />
    </div>
  );
}

/** Czy którakolwiek seria wykresu ma choć jeden pomiar. */
export function hasValues(series: { values: (number | null)[] }[]): boolean {
  return series.some((x) => x.values.some((v) => v !== null));
}

/** Przycisk pod pustym wykresem: pokaż dłuższy zakres (dane mogą być starsze niż wybrany okres). */
export function TryLongerRange({ weeks, onPick }: { weeks: number; onPick: () => void }) {
  return (
    <button type="button" onClick={onPick} className="inline-flex min-h-11 items-center self-start text-sm text-accent underline">
      {t("goals.trends.tryLonger", { count: weeks })}
    </button>
  );
}
