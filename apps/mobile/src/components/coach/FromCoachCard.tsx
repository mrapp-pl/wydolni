import { useState } from "react";
import { router } from "expo-router";
import { View } from "react-native";
import { space } from "@wydolni/ui-tokens";
import { t, tp } from "@wydolni/ui-tokens/i18n";
import { activityTitle } from "@/components/journal/format";
import { dayMonth } from "@/components/plan/format";
import { AppText } from "@/components/ui/AppText";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { TextLink } from "@/components/ui/TextLink";
import { useHasCoach } from "@/lib/coaching";
import { CoachAvatar, CoachBubble } from "./Bubble";
import { messageTime, useCoachTalk } from "./useCoachTalk";

/** "Od trenera" on Today: the newest unread message in full, with a reply one tap away. Absent when nothing is new. */
export function FromCoachCard() {
  const coached = useHasCoach();
  const { talk, reload } = useCoachTalk(coached === true);
  const [hidden, setHidden] = useState(false);
  if (!talk || hidden || (talk.unread.length === 0 && !talk.plan && talk.replies === 0)) return null;
  const first = talk.unread[0];
  const message = first?.comments.filter((m) => m.authorId !== talk.me).at(-1);
  const more = talk.unread.reduce((sum, x) => sum + x.unread, 0) - (message ? 1 : 0);
  const name = talk.coach?.name ?? null;
  return (
    <Card>
      {message ? null : (
        <View style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
          <CoachAvatar name={name} size={44} />
          <AppText variant="title">{t("coachHub.news.fromCoach")}</AppText>
        </View>
      )}
      {first && message ? (
        <>
          <AppText variant="title">{t("coachHub.news.fromCoach")}</AppText>
          <CoachBubble name={name} author={name ?? t("coachHub.comments.coach")} meta={messageTime(message.createdAt)} text={message.body} />
          <AppText variant="caption" tone="muted">{`${activityTitle(first)}, ${dayMonth(first.day)}`}</AppText>
          <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: space.lg }}>
            <Button variant="secondary" label={t("coachHub.talk.reply")} accessibilityLabel={t("coachHub.talk.replyLabel", { title: activityTitle(first), day: dayMonth(first.day) })} onPress={() => router.push({ pathname: "/dziennik/[id]", params: { id: first.activityId } })} />
            <TextLink variant="label" label={more > 0 ? t("coachHub.talk.earlier", { count: more }) : t("coachHub.talk.all")} onPress={() => router.push("/trener")} />
          </View>
        </>
      ) : null}
      <View>
      {talk.plan ? (
        <TextLink
          variant="label"
          label={tp("coachHub.news.plan", talk.plan.days, { when: talk.plan.from === talk.plan.to ? dayMonth(talk.plan.from) : `${dayMonth(talk.plan.from)} – ${dayMonth(talk.plan.to)}` })}
          onPress={() => router.navigate("/plan")}
        />
      ) : null}
      {talk.replies > 0 ? <TextLink variant="label" label={tp("coachHub.news.replies", talk.replies)} onPress={() => router.push("/silownia")} /> : null}
      <TextLink
        variant="caption"
        tone="muted"
        label={t("coachHub.news.read")}
        onPress={() => {
          setHidden(true);
          void talk.markAllSeen().then(() => {
            reload();
            setHidden(false);
          });
        }}
      />
      </View>
    </Card>
  );
}
