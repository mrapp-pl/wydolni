import { router } from "expo-router";
import { View } from "react-native";
import { addDays } from "@wydolni/core/calendar";
import { planDayHeadline } from "@wydolni/data/plan";
import { space } from "@wydolni/ui-tokens";
import { t } from "@wydolni/ui-tokens/i18n";
import { CoachAvatar, CoachBubble, OwnBubble } from "@/components/coach/Bubble";
import { messageTime, useCoachTalk } from "@/components/coach/useCoachTalk";
import { activityTitle } from "@/components/journal/format";
import { repos, useLocalData } from "@/components/plan/data";
import { dayLabel, dayMonth } from "@/components/plan/format";
import { AppText } from "@/components/ui/AppText";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { LoadErrorState } from "@/components/ui/LoadErrorState";
import { LoadingState } from "@/components/ui/LoadingState";
import { Screen } from "@/components/ui/Screen";

/** How far ahead the coach's tips are listed. */
const TIP_DAYS = 14;
/** Messages shown per workout; the rest opens with the workout. */
const LAST = 3;

/** Everything from the coach in one place: tips for the coming sessions and the talks under workouts. */
export default function CoachScreen() {
  const { talk, ready, failed, reload } = useCoachTalk();
  const plan = useLocalData((today) => repos.plan.listRange(today, addDays(today, TIP_DAYS)));
  if (failed) {
    return (
      <Screen>
        <LoadErrorState onRetry={reload} />
      </Screen>
    );
  }
  if (!ready) {
    return (
      <Screen>
        <LoadingState shape="cards" />
      </Screen>
    );
  }
  if (!talk || (!talk.coach && talk.threads.length === 0)) {
    return (
      <Screen>
        <Card>
          <EmptyState variant="page" icon="coach" title={t("coachHub.talk.noCoachTitle")} text={t("coachHub.talk.noCoachText")} />
        </Card>
      </Screen>
    );
  }
  const name = talk.coach?.name ?? null;
  const author = name ?? t("coachHub.comments.coach");
  const tips = (plan.data ?? []).filter((d) => d.coach_note && d.status === "planned");
  const unread = new Map(talk.unread.map((x) => [x.activityId, x.unread]));
  return (
    <Screen>
      {talk.coach ? (
        <View style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
          <CoachAvatar name={name} size={56} />
          <View style={{ flex: 1 }}>
            <AppText variant="caption" tone="muted">{t("coachHub.talk.yourCoach")}</AppText>
            <AppText variant="heading">{author}</AppText>
          </View>
        </View>
      ) : null}
      {tips.length > 0 ? (
        <Card>
          <AppText variant="title">{t("coachHub.talk.tips")}</AppText>
          {tips.map((d) => (
            <View key={d.id} style={{ gap: space.sm }}>
              <AppText variant="label">{`${dayLabel(d.day)} · ${planDayHeadline(d).text}`}</AppText>
              <CoachBubble name={name} author={author} text={d.coach_note!} />
            </View>
          ))}
        </Card>
      ) : null}
      <AppText variant="title">{t("coachHub.talk.threads")}</AppText>
      {talk.threads.length === 0 ? (
        <Card>
          <EmptyState icon="coach" title={t("coachHub.talk.emptyTitle")} text={t("coachHub.talk.emptyText")} action={<Button variant="secondary" label={t("coachHub.talk.openJournal")} onPress={() => router.navigate("/dziennik")} />} />
        </Card>
      ) : (
        talk.threads.map((x) => {
          const title = activityTitle(x);
          const open = () => router.push({ pathname: "/dziennik/[id]", params: { id: x.activityId } });
          const earlier = x.comments.length - LAST;
          return (
            <Card key={x.activityId}>
              <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: space.sm }}>
                <AppText variant="label" style={{ flexGrow: 1, flexShrink: 1 }}>{`${title}, ${dayMonth(x.day)}`}</AppText>
                {unread.has(x.activityId) ? <Badge tone="accent">{t("coachHub.comments.newMarker")}</Badge> : null}
              </View>
              {earlier > 0 ? <AppText variant="caption" tone="muted">{t("coachHub.talk.earlier", { count: earlier })}</AppText> : null}
              {x.comments.slice(-LAST).map((m) =>
                m.authorId === talk.me ? (
                  <OwnBubble key={m.id} author={t("coachHub.comments.you")} meta={messageTime(m.createdAt)} text={m.body} />
                ) : (
                  <CoachBubble key={m.id} name={name} author={author} meta={messageTime(m.createdAt)} text={m.body} />
                ),
              )}
              <Button variant="secondary" label={t("coachHub.talk.reply")} accessibilityLabel={t("coachHub.talk.replyLabel", { title, day: dayMonth(x.day) })} onPress={open} />
            </Card>
          );
        })
      )}
    </Screen>
  );
}
