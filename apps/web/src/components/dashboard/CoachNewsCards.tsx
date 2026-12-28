"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { hasNews } from "@wydolni/core/coach-news";
import { t, tp } from "@wydolni/ui-tokens/i18n";
import { useAthletes } from "@/components/coach/access";
import { newsParts } from "@/components/coach/news";
import { athleteHref, athleteLabel } from "@/components/coach/sections";
import { activityTitle } from "@/components/journal/format";
import { dayMonth, daySpan } from "@/components/plan/format";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { SectionTitle } from "@/components/ui/SectionTitle";
import { useAthletesNews, useCoachMessages } from "@/lib/coach-news";
import { useCoachesAnyone } from "@/lib/coaching";
import { ATHLETES_HREF } from "@/lib/navigation";

const MAX_THREADS = 3;

function NewsLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <li>
      <Link href={href} className="inline-flex min-h-11 items-center text-md text-ink underline underline-offset-2 hover:text-accent">
        {children}
      </Link>
    </li>
  );
}

/** "Od trenera": unread comments, strength replies and changed days ahead, each leading to its place; absent when nothing is new. */
export function FromCoachCard() {
  const news = useCoachMessages();
  const [read, setRead] = useState(false);
  if (read || !news || (news.threads.length === 0 && !news.plan && news.replies === 0)) return null;
  return (
    <Card className="flex flex-col gap-1">
      <SectionTitle
        action={
          <Button
            variant="ghost"
            size="sm"
            className="pointer-coarse:min-h-11"
            onClick={() => {
              news.markSeen();
              setRead(true);
            }}
          >
            {t("coachHub.news.read")}
          </Button>
        }
      >
        {t("coachHub.news.fromCoach")}
      </SectionTitle>
      <ul className="flex flex-col">
        {news.threads.slice(0, MAX_THREADS).map((thread) => (
          <NewsLink key={thread.activityId} href={`/app/dziennik/${thread.activityId}`}>
            {t("coachHub.news.comment", { comments: tp("coachHub.activities.newComments", thread.unread), title: activityTitle(thread), day: dayMonth(thread.day) })}
          </NewsLink>
        ))}
        {news.threads.length > MAX_THREADS ? (
          <NewsLink href="/app/dziennik">{t("coachHub.news.moreComments", { count: news.threads.length - MAX_THREADS })}</NewsLink>
        ) : null}
        {news.replies > 0 ? <NewsLink href="/app/silownia">{tp("coachHub.news.replies", news.replies)}</NewsLink> : null}
        {news.plan ? (
          <NewsLink href="/app/plan">
            {tp("coachHub.news.plan", news.plan.days, { when: news.plan.from === news.plan.to ? dayMonth(news.plan.from) : daySpan(news.plan.from, news.plan.to) })}
          </NewsLink>
        ) : null}
      </ul>
    </Card>
  );
}

function AthletesNews({ first }: { first: boolean }) {
  const { state } = useAthletes();
  const list = state?.kind === "ok" ? state : null;
  const news = useAthletesNews(list);
  const fresh = list?.athletes.filter((a) => {
    const own = news?.get(a.athleteId);
    return own !== undefined && hasNews(own);
  });
  if (!news || !fresh || (fresh.length === 0 && !first)) return null;
  return (
    <Card className="flex flex-col gap-1">
      <SectionTitle>{t("coachHub.news.athletes")}</SectionTitle>
      {fresh.length === 0 ? <p className="text-md text-muted">{t("coachHub.news.nothing")}</p> : null}
      <ul className="flex flex-col">
        {fresh.map((a) => {
          const own = news.get(a.athleteId)!;
          return (
            <NewsLink key={a.athleteId} href={athleteHref(a.athleteId, own.workouts + own.comments > 0 ? "activities" : own.planNotes > 0 ? "plan" : "strength")}>
              {athleteLabel(a)}: {newsParts(own).join(", ")}
            </NewsLink>
          );
        })}
        {first ? <NewsLink href={ATHLETES_HREF}>{t("coachHub.news.all")}</NewsLink> : null}
      </ul>
    </Card>
  );
}

/**
 * For a coach: athletes with something new since the last visit, each leading to their card; absent otherwise. `first` =
 * the screen starts with it (a coach without a plan of their own): then it also says that nothing is new.
 */
export function AthletesNewsCard({ first = false }: { first?: boolean }) {
  return useCoachesAnyone() ? <AthletesNews first={first} /> : null;
}

/** Someone waits for an answer or changed the plan; both cards are absent when nothing is new (except `first`). */
export function CoachNewsCards({ first }: { first: boolean }) {
  return (
    <>
      <FromCoachCard />
      <AthletesNewsCard first={first} />
    </>
  );
}
