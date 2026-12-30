"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { filterActivities, hillyFromSearch, JOURNAL_PERIODS, journalQuery, periodRange, searchWithHilly, sportsInRows, type JournalPeriod } from "@wydolni/core/activity-filter";
import { groupByWeek, sliceWeeks, weekStartOf, type ActivitySport } from "@wydolni/core/activity-model";
import { todayLocal } from "@wydolni/core/calendar";
import { hasShortLoadHistory } from "@wydolni/core/training-load";
import { HILLY_MIN_CLIMB_PER_KM, isHilly } from "@wydolni/core/climb";
import type { ActivityRow } from "@wydolni/data/activities";
import { t, tp } from "@wydolni/ui-tokens/i18n";
import { Badge } from "@/components/ui/Badge";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { FilterChip } from "@/components/ui/FilterChip";
import { SEARCH_INPUT_CLASS } from "@/components/ui/layout";
import { Icon } from "@/components/ui/Icon";
import { PanelPage } from "@/components/panel/PanelPage";
import { useStorageNote } from "@/lib/account";
import { CsvDownloadButton } from "@/components/ui/CsvDownloadButton";
import { activityTitle, durationText, kmText, rate, shortDate, weekLabel, weekTotal } from "./format";
import { manualFormDay, showHeaderManualButton, wantsManualForm } from "./links";
import { ImportCard } from "./ImportCard";
import { LoadCard } from "./LoadCard";
import { WeekEffortCard } from "./WeekEffortCard";
import { createPlanLinks } from "@wydolni/data/plan-link";
import { createProfileRepo } from "@wydolni/data/profile";
import { getStore } from "@/lib/data";
import { ManualForm } from "./ManualForm";
import { DuplicatesCard } from "./DuplicatesCard";
import { ConsistencyCard } from "./ConsistencyCard";
import { RemovedBanner } from "./RemovedBanner";
import { useCoachMessages } from "@/lib/coach-news";
import { useActivities } from "./useJournal";
import { WeekClimb } from "./WeekClimb";
import { Loading } from "@/components/plan/ui";
import { UpdatedLine } from "@/components/ui/UpdatedLine";

/**
 * One activity row of a list (journal and the coach's view of an athlete). `href` defaults to the own journal;
 * `withHr` adds the average heart rate; `badge` is an extra label under the title (e.g. new comments).
 */
export function ActivityItem({ a, href, withHr = false, badge }: { a: ActivityRow; href?: string; withHr?: boolean; badge?: ReactNode }) {
  const km = kmText(a.distance_m);
  const time = durationText(a.duration_s);
  const pace = rate(a)?.text ?? null;
  const hr = withHr && a.avg_hr !== null ? `${Math.round(a.avg_hr)} ${t("journal.unitSuffix.bpm")}` : null;
  return (
    <li>
      <Link
        href={href ?? `/app/dziennik/${a.id}`}
        className="-mx-2 flex min-h-12 pointer-coarse:min-h-14 items-center gap-3 rounded-control px-2 py-2 hover:bg-zebra focus-visible:bg-zebra"
      >
        <div className="flex min-w-0 flex-1 flex-col">
          <span className="text-sm text-muted">{shortDate(a.local_date)}</span>
          <span className="flex min-w-0 items-center gap-2 text-md font-semibold text-ink">
            <span className="truncate">{activityTitle(a)}</span>
            {a.catalog_unit_code ? (
              <Badge>{a.catalog_unit_code}</Badge>
            ) : null}
          </span>
          {badge}
        </div>
        <div className="flex shrink-0 flex-col items-end font-numeric">
          <span className="text-lg font-semibold text-ink">{km ? `${km} ${t("journal.unitSuffix.km")}` : time}</span>
          <span className="text-sm text-muted">{[km ? time : null, pace].filter(Boolean).join(" · ")}</span>
          {hr ? <span className="text-sm text-muted">{hr}</span> : null}
        </div>
        <Icon name="chevronRight" size={18} className="shrink-0 text-muted" />
      </Link>
    </li>
  );
}

/** Tygodnie widoczne na starcie i dokładane jednym kliknięciem (jak na telefonie, ale dłuższa strona = więcej). */
const WEEKS_PER_PAGE = 12;

const noSubscription = () => () => {};

export function JournalScreen() {
  const router = useRouter();
  const { repo, rows, loadedAt, error, reload } = useActivities();
  const profileRepo = useMemo(() => createProfileRepo(getStore()), []);
  const fromCoach = useCoachMessages();
  const unread = new Map(fromCoach?.threads.map((thread) => [thread.activityId, thread.unread]));
  const links = useMemo(() => createPlanLinks(getStore()), []);
  // Skrót z pulpitu (`/app/dziennik#dodaj`) otwiera formularz; hash znamy dopiero w przeglądarce (prerender: zamknięty).
  const linked = useSyncExternalStore(noSubscription, () => wantsManualForm(window.location.hash), () => false);
  const linkedDay = useSyncExternalStore(noSubscription, () => manualFormDay(window.location.hash), () => null);
  const [manualChoice, setManual] = useState<boolean | null>(null);
  // The `t` shortcut pressed on this screen changes only the hash: open the form again, also after it was closed.
  useEffect(() => {
    const onHash = () => {
      if (wantsManualForm(window.location.hash)) setManual(true);
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);
  const manual = manualChoice ?? linked;
  const storageNote = useStorageNote();
  // Filtr tylko w pamięci (bez zapisu). Okres liczony od dziś, więc dopiero po wczytaniu danych.
  const [sport, setSport] = useState<ActivitySport | null>(null);
  const [period, setPeriod] = useState<JournalPeriod>("all");
  const [query, setQuery] = useState("");
  // `?teren=pagorkowate` (e.g. the race page link, #2230) turns the hilly filter on; a click overrides it and updates the URL.
  const hillyLinked = useSyncExternalStore(noSubscription, () => hillyFromSearch(window.location.search), () => false);
  const [hillyChoice, setHillyChoice] = useState<boolean | null>(null);
  const hilly = hillyChoice ?? hillyLinked;
  const setHilly = (on: boolean) => {
    setHillyChoice(on);
    window.history.replaceState(window.history.state, "", `${window.location.pathname}${searchWithHilly(window.location.search, on)}${window.location.hash}`);
  };
  const filtered = rows ? filterActivities(rows, { sports: sport ? [sport] : [], query, hilly, ...periodRange(period, todayLocal()) }) : [];
  const filterActive = sport !== null || period !== "all" || hilly || journalQuery(query) !== null;
  const allWeeks = rows ? groupByWeek(filtered) : [];
  const [visibleWeeks, setVisibleWeeks] = useState(WEEKS_PER_PAGE);
  const [revealed, setRevealed] = useState(0);
  const resetPaging = () => {
    setVisibleWeeks(WEEKS_PER_PAGE);
    setRevealed(0);
  };
  const { shown: weeks, hasMore } = sliceWeeks(allWeeks, visibleWeeks);
  // Po „Pokaż wcześniejsze” fokus przechodzi na pierwszy nowy tydzień (nie zostaje na przycisku, który się przesuwa).
  const focusWeek = useRef<string | null>(null);
  useEffect(() => {
    const id = focusWeek.current;
    if (!id) return;
    focusWeek.current = null;
    document.getElementById(id)?.focus();
  }, [visibleWeeks]);
  const showEarlier = () => {
    const next = Math.min(visibleWeeks + WEEKS_PER_PAGE, allWeeks.length);
    focusWeek.current = allWeeks[visibleWeeks] ? `week-${allWeeks[visibleWeeks].weekStart}` : null;
    setRevealed(next - visibleWeeks);
    setVisibleWeeks(next);
  };
  // Bieżąca data dopiero po wczytaniu danych (na kliencie) — nie w trakcie prerenderu.
  const thisWeek = rows ? weekStartOf(todayLocal()) : null;
  const loadCardLast = rows !== null && hasShortLoadHistory(rows.map((r) => ({ date: r.local_date })), todayLocal());

  return (
    <PanelPage
        title={t("panel.journal.title")}
        lead={[t("journal.lead"), storageNote].filter(Boolean).join(" ")}
        action={
          <div className="flex flex-wrap gap-2">
            {rows && rows.length > 0 ? (
              <ButtonLink href="/app/rok" variant="secondary" size="sm">
                {t("journal.year.open")}
              </ButtonLink>
            ) : null}
            {rows && rows.length > 0 ? (
              <CsvDownloadButton kind="training" size="sm">
                {t("journal.exportCsv")}
              </CsvDownloadButton>
            ) : null}
            {showHeaderManualButton(manual, rows ? rows.length : null) ? (
              <Button variant="secondary" size="sm" onClick={() => setManual(true)}>
                <Icon name="plus" size={16} />
                {t("journal.manual.open")}
              </Button>
            ) : null}
          </div>
        }
    >
      <RemovedBanner repo={repo} links={links} onRestored={reload} />
      {manual ? (
        <ManualForm
          repo={repo}
          // The day of the link is for the form it opened; the journal's own button starts with today.
          day={manualChoice === null ? linkedDay : null}
          links={links}
          onCancel={() => setManual(false)}
          onSaved={(id) => {
            setManual(false);
            router.push(`/app/dziennik/${id}`);
          }}
        />
      ) : null}

      {rows !== null ? <UpdatedLine updatedAt={loadedAt} onRefresh={reload} /> : null}

      {rows === null ? (
        <Loading text={t("journal.loading")} error={error} onRetry={reload} skeleton="list" />
      ) : rows.length === 0 ? (
        <>
        <Card key="empty">
          <EmptyState
            variant="page"
            title={t("journal.emptyTitle")}
            icon="journal"
            text={t("journal.empty")}
            action={
              !manual ? (
                <Button size="sm" onClick={() => setManual(true)}>
                  <Icon name="plus" size={16} />
                  {t("journal.manual.open")}
                </Button>
              ) : undefined
            }
          />
        </Card>
        {/* Ten sam klucz w obu gałęziach: pierwszy import do pustego dziennika nie gubi podsumowania ani „Cofnij import”. */}
        <ImportCard key="import" repo={repo} onImported={reload} />
        </>
      ) : (
        <>
        <ImportCard key="import" repo={repo} onImported={reload} />
        <DuplicatesCard repo={repo} links={links} rows={rows} onChanged={reload} />
        <ConsistencyCard rows={rows} today={todayLocal()} />
        {loadCardLast ? null : <LoadCard key="load" rows={rows} today={todayLocal()} />}
        <WeekEffortCard repo={repo} profile={profileRepo} rows={rows} today={todayLocal()} />
        <JournalFilter sports={sportsInRows(rows)} sport={sport} period={period} shown={filtered.length} query={query} onQuery={(v) => { setQuery(v); resetPaging(); }} onSport={(v) => { setSport(v); resetPaging(); }} onPeriod={(v) => { setPeriod(v); resetPaging(); }} hilly={hilly} onHilly={rows.some(isHilly) ? (v) => { setHilly(v); resetPaging(); } : undefined} />
        {filtered.length === 0 && filterActive ? (
          <Card>
            <EmptyState
              title={t("journal.filter.emptyTitle")}
              icon="journal"
              text={hilly ? t("journal.filter.emptyHilly", { min: HILLY_MIN_CLIMB_PER_KM }) : t("journal.filter.empty")}
              action={
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    setSport(null);
                    setPeriod("all");
                    setQuery("");
                    setHilly(false);
                    resetPaging();
                  }}
                >
                  {t("journal.filter.clear")}
                </Button>
              }
            />
          </Card>
        ) : null}
        {weeks.map((week) => (
          <Card key={week.weekStart} className="offscreen-skip flex flex-col gap-2" aria-labelledby={`week-${week.weekStart}`}>
            <header className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-line pb-2">
              <h2 id={`week-${week.weekStart}`} tabIndex={-1} className="text-md font-semibold text-ink outline-none focus-visible:underline">
                {week.weekStart === thisWeek ? t("journal.week.current") : weekLabel(week.weekStart, week.weekEnd)}
              </h2>
              <p className="font-numeric text-md text-muted">
                <span className="font-semibold text-ink">
                  {weekTotal(week)}
                </span>
                {" · "}
                {tp("journal.workouts", week.count)}
                <WeekClimb items={week.items} />
              </p>
            </header>
            <ul className="flex flex-col divide-y divide-line">
              {week.items.map((a) => (
                <ActivityItem
                  key={a.id}
                  a={a}
                  badge={unread.has(a.id) ? <Badge size="xs" tone="accent" className="self-start">{tp("coachHub.activities.newComments", unread.get(a.id)!)}</Badge> : undefined}
                />
              ))}
            </ul>
          </Card>
        ))}
        {hasMore ? (
          <Button variant="secondary" className="min-h-11 self-center" onClick={showEarlier}>
            {t("journal.week.showEarlier")}
          </Button>
        ) : null}
        {/* Under four weeks the card only reports progress, so the runs come first (#2445). */}
        {loadCardLast ? <LoadCard key="load" rows={rows} today={todayLocal()} /> : null}
        <p role="status" className="sr-only">
          {revealed > 0 ? tp("journal.week.revealed", revealed) : ""}
        </p>
        </>
      )}
    </PanelPage>
  );
}

export function JournalFilter({
  sports,
  sport,
  period,
  shown,
  query,
  onQuery,
  onSport,
  onPeriod,
  hilly = false,
  onHilly,
}: {
  sports: readonly ActivitySport[];
  sport: ActivitySport | null;
  period: JournalPeriod;
  shown: number;
  /** Text search over title and note; omit both to hide the field. */
  query?: string;
  onQuery?: (q: string) => void;
  onSport: (s: ActivitySport | null) => void;
  onPeriod: (p: JournalPeriod) => void;
  /** Hilly terrain only; pass `onHilly` only when the journal has hilly trainings, otherwise the chip is hidden. */
  hilly?: boolean;
  onHilly?: (on: boolean) => void;
}) {
  const showSports = sports.length > 1;
  return (
    <section aria-label={t("journal.filter.title")} className="flex flex-col gap-2">
      {onQuery ? (
        <div role="search" className="flex flex-col gap-1">
          <label htmlFor="journal-search" className="text-sm font-semibold text-ink">
            {t("journal.filter.search")}
          </label>
          <input
            id="journal-search"
            type="search"
            enterKeyHint="search"
            autoComplete="off"
            value={query ?? ""}
            placeholder={t("journal.filter.searchPlaceholder")}
            onChange={(e) => onQuery(e.target.value)}
            className={SEARCH_INPUT_CLASS}
          />
        </div>
      ) : null}
      {showSports ? (
        <div role="group" aria-label={t("journal.filter.sports")} className="flex flex-wrap gap-2">
          <FilterChip pressed={sport === null} onClick={() => onSport(null)}>
            {t("journal.filter.all")}
          </FilterChip>
          {sports.map((s) => (
            <FilterChip key={s} pressed={sport === s} onClick={() => onSport(sport === s ? null : s)}>
              {t(`journal.sport.${s}`)}
            </FilterChip>
          ))}
        </div>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <div role="group" aria-label={t("journal.filter.period")} className="flex flex-wrap gap-2">
          {JOURNAL_PERIODS.map((p) => (
            <FilterChip key={p} pressed={period === p} onClick={() => onPeriod(p)}>
              {t(`journal.filter.periods.${p}`)}
            </FilterChip>
          ))}
        </div>
        {onHilly ? (
          <FilterChip pressed={hilly} onClick={() => onHilly(!hilly)}>
            {t("journal.filter.hilly", { min: HILLY_MIN_CLIMB_PER_KM })}
          </FilterChip>
        ) : null}
      </div>
      <p role="status" className="sr-only">
        {tp("journal.filter.shown", shown)}
      </p>
    </section>
  );
}
