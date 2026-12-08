"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, useSyncExternalStore } from "react";
import { activitiesToCsv } from "@wydolni/core/activity-csv";
import { groupByWeek, weekStartOf } from "@wydolni/core/activity-model";
import { todayLocal } from "@wydolni/core/calendar";
import type { ActivityRow } from "@wydolni/data/activities";
import { t, tp } from "@wydolni/ui-tokens/i18n";
import { Badge } from "@/components/ui/Badge";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Icon } from "@/components/ui/Icon";
import { PanelPage } from "@/components/panel/PanelPage";
import { useStorageNote } from "@/lib/account";
import { downloadBlob } from "@/lib/download";
import { activityTitle, durationText, kmText, paceText, shortDate, weekLabel } from "./format";
import { showHeaderManualButton, wantsManualForm } from "./links";
import { ImportCard } from "./ImportCard";
import { LoadCard } from "./LoadCard";
import { WeekEffortCard } from "./WeekEffortCard";
import { createProfileRepo } from "@wydolni/data/profile";
import { getStore } from "@/lib/data";
import { ManualForm } from "./ManualForm";
import { DuplicatesCard } from "./DuplicatesCard";
import { ConsistencyCard } from "./ConsistencyCard";
import { RemovedActivityNotice } from "./RemovedActivityNotice";
import { useActivities } from "./useJournal";
import { Loading } from "@/components/plan/ui";

function ActivityItem({ a }: { a: ActivityRow }) {
  const km = kmText(a.distance_m);
  const time = durationText(a.duration_s);
  const pace = paceText(a.duration_s, a.distance_m);
  return (
    <li>
      <Link
        href={`/app/dziennik/${a.id}`}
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
        </div>
        <div className="flex shrink-0 flex-col items-end font-numeric">
          <span className="text-lg font-semibold text-ink">{km ? `${km} ${t("journal.unitSuffix.km")}` : time}</span>
          <span className="text-sm text-muted">{[km ? time : null, pace ? `${pace}${t("journal.unitSuffix.pace")}` : null].filter(Boolean).join(" · ")}</span>
        </div>
        <Icon name="chevronRight" size={18} className="shrink-0 text-muted" />
      </Link>
    </li>
  );
}

const noSubscription = () => () => {};

export function JournalScreen() {
  const router = useRouter();
  const { repo, rows, error, reload } = useActivities();
  const profileRepo = useMemo(() => createProfileRepo(getStore()), []);
  // Skrót z pulpitu (`/app/dziennik#dodaj`) otwiera formularz; hash znamy dopiero w przeglądarce (prerender: zamknięty).
  const linked = useSyncExternalStore(noSubscription, () => wantsManualForm(window.location.hash), () => false);
  const [manualChoice, setManual] = useState<boolean | null>(null);
  const manual = manualChoice ?? linked;
  const storageNote = useStorageNote();
  const weeks = rows ? groupByWeek(rows) : [];
  // Bieżąca data dopiero po wczytaniu danych (na kliencie) — nie w trakcie prerenderu.
  const thisWeek = rows ? weekStartOf(todayLocal()) : null;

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
              <Button
                variant="secondary"
                size="sm"
                onClick={() =>
                  downloadBlob(
                    new Blob([activitiesToCsv(rows)], { type: "text/csv;charset=utf-8" }),
                    `wydolni-treningi-${todayLocal()}.csv`,
                  )
                }
              >
                {t("journal.exportCsv")}
              </Button>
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
      <RemovedActivityNotice repo={repo} onRestored={reload} />
      {manual ? (
        <ManualForm
          repo={repo}
          onCancel={() => setManual(false)}
          onSaved={(id) => {
            setManual(false);
            router.push(`/app/dziennik/${id}`);
          }}
        />
      ) : null}

      {rows === null ? (
        <Loading text={t("journal.loading")} error={error} onRetry={reload} skeleton="list" />
      ) : rows.length === 0 ? (
        <>
        <Card>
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
        <ImportCard repo={repo} onImported={reload} />
        </>
      ) : (
        <>
        <ImportCard repo={repo} onImported={reload} />
        <DuplicatesCard repo={repo} rows={rows} onChanged={reload} />
        <ConsistencyCard rows={rows} today={todayLocal()} />
        <LoadCard rows={rows} today={todayLocal()} />
        <WeekEffortCard repo={repo} profile={profileRepo} rows={rows} today={todayLocal()} />
        {weeks.map((week) => (
          <Card key={week.weekStart} className="offscreen-skip flex flex-col gap-2" aria-labelledby={`week-${week.weekStart}`}>
            <header className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-line pb-2">
              <h2 id={`week-${week.weekStart}`} className="text-md font-semibold text-ink">
                {week.weekStart === thisWeek ? t("journal.week.current") : weekLabel(week.weekStart, week.weekEnd)}
              </h2>
              <p className="font-numeric text-md text-muted">
                <span className="font-semibold text-ink">
                  {t("journal.week.total", { km: kmText(week.distanceM) ?? "0", time: durationText(week.durationS) ?? "0:00" })}
                </span>
                {" · "}
                {tp("journal.workouts", week.count)}
              </p>
            </header>
            <ul className="flex flex-col divide-y divide-line">
              {week.items.map((a) => (
                <ActivityItem key={a.id} a={a} />
              ))}
            </ul>
          </Card>
        ))}
        </>
      )}
    </PanelPage>
  );
}
