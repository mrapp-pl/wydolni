import type { AthleteNews } from "@wydolni/core/coach-news";
import { tp } from "@wydolni/ui-tokens/i18n";

/** What the coach has not seen of one athlete, as short texts ("1 nowy trening"); empty when nothing is new. */
export function newsParts(news: AthleteNews | undefined): string[] {
  if (!news) return [];
  return [
    news.comments > 0 ? tp("coachHub.activities.newComments", news.comments) : null,
    news.workouts > 0 ? tp("coachHub.news.workouts", news.workouts) : null,
    news.planNotes > 0 ? tp("coachHub.news.planNotes", news.planNotes) : null,
    news.strengthNotes > 0 ? tp("strength.athletes.newNotes", news.strengthNotes) : null,
  ].filter((text) => text !== null);
}
