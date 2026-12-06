import type { GoalIssue } from "@wydolni/core/goals";
import { t } from "@wydolni/ui-tokens/i18n";
import { StorageNote } from "@/components/auth/StorageNote";
import { dayMonth } from "@/components/plan/format";
import { Icon } from "@/components/ui/Icon";

/** „2 listopada 2026” (rok tylko, gdy inny niż `today`). */
export function dateLong(day: string, today?: string): string {
  return today && today.slice(0, 4) === day.slice(0, 4) ? dayMonth(day) : `${dayMonth(day)} ${day.slice(0, 4)}`;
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
