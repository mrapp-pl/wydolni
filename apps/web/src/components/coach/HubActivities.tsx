"use client";

import { useEffect, useMemo, useState } from "react";
import { countUnreadComments, type ThreadComment } from "@wydolni/core/activity-comments";
import { todayLocal } from "@wydolni/core/calendar";
import type { KeyValueStore } from "@wydolni/data";
import { createActivitiesRepo, type ActivityRow } from "@wydolni/data/activities";
import { createActivityCommentsRepo } from "@wydolni/data/activity-comments";
import { createProfileRepo } from "@wydolni/data/profile";
import type { WydolniClient } from "@wydolni/data/supabase";
import { t, tp } from "@wydolni/ui-tokens/i18n";
import { ConsistencyCard } from "@/components/journal/ConsistencyCard";
import { ActivityItem } from "@/components/journal/JournalScreen";
import { LoadCard } from "@/components/journal/LoadCard";
import { WeekEffortCard } from "@/components/journal/WeekEffortCard";
import { Loading } from "@/components/plan/ui";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { SectionTitle } from "@/components/ui/SectionTitle";
import { readSeenComments } from "@/lib/comments-seen";

const PAGE = 20;

/** The athlete's activities (read-only store; Strava rows never reach a coach), newest first; null = loading. */
function useAthleteActivities(store: KeyValueStore) {
  const repo = useMemo(() => createActivitiesRepo(store), [store]);
  const [rows, setRows] = useState<ActivityRow[] | null>(null);
  const [error, setError] = useState(false);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let alive = true;
    repo.list().then(
      (list) => {
        if (alive) setRows(list);
      },
      () => {
        if (alive) setError(true);
      },
    );
    return () => {
      alive = false;
    };
  }, [repo, tick]);
  const retry = () => {
    setError(false);
    setTick((n) => n + 1);
  };
  return { repo, rows, error, retry };
}

export const coachActivityHref = (athleteId: string, activityId: string) => `/app/trener/podopieczni/${athleteId}/trening/${activityId}`;

/** "Treningi": list with distance, time, pace and HR; a badge for new comments from the athlete. */
export function HubActivities({ client, store, athleteId, coachId }: { client: WydolniClient; store: KeyValueStore; athleteId: string; coachId: string }) {
  const { rows, error, retry } = useAthleteActivities(store);
  const [shown, setShown] = useState(PAGE);
  const [threads, setThreads] = useState<Map<string, ThreadComment[]>>(new Map());
  const visible = useMemo(() => (rows ?? []).slice(0, shown), [rows, shown]);
  const ids = visible.map((a) => a.id).join(",");

  useEffect(() => {
    if (!ids) return;
    let alive = true;
    void createActivityCommentsRepo(client)
      .threads(ids.split(","))
      .then((res) => {
        if (alive && res.ok) setThreads(res.data);
      });
    return () => {
      alive = false;
    };
  }, [client, ids]);

  if (!rows) return <Loading text={t("coachHub.hub.loading")} error={error} onRetry={retry} />;
  const seen = readSeenComments();
  return (
    <Card className="flex flex-col gap-3">
      <SectionTitle size="lg" note={t("coachHub.activities.note")}>{t("coachHub.activities.title")}</SectionTitle>
      {rows.length === 0 ? (
        <EmptyState icon="journal" text={t("coachHub.activities.empty")} />
      ) : (
        <ul className="flex flex-col">
          {visible.map((a) => {
            const thread = threads.get(a.id) ?? [];
            const unread = countUnreadComments(thread, coachId, seen[a.id]);
            const badge =
              unread > 0 ? (
                <Badge size="xs" tone="accent" className="self-start">{tp("coachHub.activities.newComments", unread)}</Badge>
              ) : thread.length > 0 ? (
                <span className="text-sm text-muted">{tp("coachHub.activities.comments", thread.length)}</span>
              ) : null;
            return <ActivityItem key={a.id} a={a} href={coachActivityHref(athleteId, a.id)} withHr badge={badge} />;
          })}
        </ul>
      )}
      {rows.length > shown ? (
        <Button variant="secondary" className="self-start" onClick={() => setShown((n) => n + PAGE)}>
          {t("coachHub.activities.more")}
        </Button>
      ) : null}
    </Card>
  );
}

/** "Analizy": the journal's regularity, load and week-effort cards on the athlete's activities. `canReadHealth` = `wellness_read`. */
export function HubAnalysis({ store, canReadHealth }: { store: KeyValueStore; canReadHealth: boolean }) {
  const { repo, rows, error, retry } = useAthleteActivities(store);
  const profile = useMemo(() => createProfileRepo(store), [store]);
  if (!rows) return <Loading text={t("coachHub.hub.loading")} error={error} onRetry={retry} />;
  if (rows.length === 0) {
    return (
      <Card>
        <EmptyState icon="trends" text={t("coachHub.analysis.empty")} />
      </Card>
    );
  }
  const today = todayLocal();
  return (
    <>
      <ConsistencyCard rows={rows} today={today} />
      <LoadCard rows={rows} today={today} athlete={{ store, readResting: canReadHealth }} />
      <WeekEffortCard repo={repo} profile={profile} rows={rows} today={today} />
    </>
  );
}
