import { useCallback, useRef, useState, type ComponentRef } from "react";
import { useFocusEffect } from "expo-router";
import { View } from "react-native";
import { COMMENT_MAX_LENGTH, commentBody, lastCommentAt } from "@wydolni/core/activity-comments";
import { PENDING_DELETE_MS } from "@wydolni/core/pending-delete";
import { createActivityCommentsRepo, type ActivityComment } from "@wydolni/data/activity-comments";
import { hasActivityCoach } from "@wydolni/data/coach-athletes";
import { activeCoach } from "@wydolni/data/coach-news";
import { space } from "@wydolni/ui-tokens";
import { t } from "@wydolni/ui-tokens/i18n";
import type { TextInput } from "react-native";
import { AppText } from "@/components/ui/AppText";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ErrorText } from "@/components/ui/ErrorText";
import { Field } from "@/components/ui/Field";
import { FilterChip } from "@/components/ui/FilterChip";
import { TextLink } from "@/components/ui/TextLink";
import { useToast } from "@/components/ui/Toast";
import { markSeen, readSeenComments } from "@/lib/commentsSeen";
import { supabase } from "@/lib/supabase";
import { usePendingDelete } from "@/lib/usePendingDelete";
import { CoachBubble, OwnBubble } from "./Bubble";
import { messageTime, signedInUser } from "./useCoachTalk";

const repo = supabase ? createActivityCommentsRepo(supabase) : null;
const QUICK = ["easy", "right", "hard", "question"] as const;

interface Ready {
  me: string;
  name: string | null;
  comments: ActivityComment[];
  /** "seen" mark from before this visit: later messages are marked as new while the screen is open */
  seenBefore: string | null;
  /** Someone can read this workout now. Without that the talk stays readable, but there is nobody to write to. */
  canReply: boolean;
}

/** null = no account or nothing to show here. */
async function load(activityId: string): Promise<Ready | null> {
  const me = await signedInUser();
  if (!supabase || !repo || !me) return null;
  const [list, coached, coach, seen] = await Promise.all([repo.list(activityId), hasActivityCoach(supabase, me), activeCoach(supabase, me).catch(() => null), readSeenComments()]);
  if (!list.ok) {
    if (list.reason === "no_access") return null;
    throw new Error(list.reason);
  }
  if (coached !== true && list.data.length === 0) return null;
  void markSeen({ [activityId]: lastCommentAt(list.data) });
  return { me, name: coach?.name ?? null, comments: list.data, seenBefore: seen[activityId] ?? null, canReply: coached !== false };
}

/** Conversation with the coach under one workout, as message bubbles. Nothing in local mode or without a coach. */
export function CoachThread({ activityId }: { activityId: string }) {
  const [state, setState] = useState<Ready | null>(null);
  const [failed, setFailed] = useState(false);
  const [tick, setTick] = useState(0);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [sendFailed, setSendFailed] = useState(false);
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  const toast = useToast();
  const reload = useCallback(() => setTick((n) => n + 1), []);

  useFocusEffect(
    useCallback(() => {
      let alive = true;
      load(activityId).then(
        (next) => {
          if (!alive) return;
          setFailed(false);
          // A reload of the open screen keeps the "new" markers from the first look.
          setState((prev) => (next && prev ? { ...next, seenBefore: prev.seenBefore } : next));
        },
        () => alive && setFailed(true),
      );
      return () => {
        alive = false;
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps -- `tick` asks again
    }, [activityId, tick]),
  );

  const removal = usePendingDelete(async (id) => {
    const res = repo && state ? await repo.remove(id, state.me) : null;
    if (!res?.ok) toast.show({ message: t("coachHub.comments.removeError") });
  }, reload);

  if (!repo || (!state && !failed)) return null;
  if (!state) {
    return (
      <Card>
        <AppText variant="title">{t("coachHub.comments.titleAthlete")}</AppText>
        <ErrorText variant="body">{t("coachHub.comments.loadError")}</ErrorText>
        <Button variant="secondary" label={t("coachHub.comments.retry")} onPress={reload} />
      </Card>
    );
  }

  const body = commentBody(text);
  const tooLong = text.trim().length > COMMENT_MAX_LENGTH;
  const shown = state.comments.filter((m) => !removal.state.pending.includes(m.id));

  async function send() {
    if (!repo || !state || body === null || sending) return;
    setSending(true);
    setSendFailed(false);
    const res = await repo.add(activityId, state.me, body).catch(() => null);
    setSending(false);
    if (!res?.ok) {
      setSendFailed(true); // the text stays in the field
      return;
    }
    setText("");
    setState((prev) => (prev ? { ...prev, comments: [...prev.comments, res.data] } : prev));
    void markSeen({ [activityId]: res.data.createdAt });
    toast.show({ message: t("coachHub.comments.sent") });
  }

  function remove(id: string) {
    removal.schedule(id);
    toast.show({ message: t("coachHub.talk.removed"), undoLabel: t("common.undo"), durationMs: PENDING_DELETE_MS, onUndo: () => removal.undo(id) });
  }

  return (
    <Card>
      <View style={{ gap: space.xs }}>
        <AppText variant="title">{t("coachHub.comments.titleAthlete")}</AppText>
        <AppText variant="caption" tone="muted">
          {t("coachHub.comments.privacy")}
        </AppText>
      </View>
      {shown.length === 0 ? (
        <AppText tone="muted">{t("coachHub.comments.empty")}</AppText>
      ) : (
        <View accessibilityRole="list" accessibilityLabel={t("coachHub.comments.list")} style={{ gap: space.md }}>
          {shown.map((m) =>
            m.authorId === state.me ? (
              <View key={m.id} style={{ alignItems: "flex-end" }}>
                <OwnBubble text={m.body} author={t("coachHub.comments.you")} meta={[messageTime(m.createdAt), m.editedAt ? t("coachHub.comments.edited") : null].filter(Boolean).join(" · ")} />
                <View style={{ flexDirection: "row" }}>
                  <TextLink variant="caption" tone="muted" label={t("coachHub.comments.remove")} accessibilityLabel={t("coachHub.comments.removeLabel", { time: messageTime(m.createdAt) })} onPress={() => remove(m.id)} />
                </View>
              </View>
            ) : (
              <CoachBubble
                key={m.id}
                name={state.name}
                author={state.name ?? t("coachHub.comments.coach")}
                meta={[messageTime(m.createdAt), m.editedAt ? t("coachHub.comments.edited") : null].filter(Boolean).join(" · ")}
                fresh={state.seenBefore === null || m.createdAt > state.seenBefore ? t("coachHub.comments.newMarker") : undefined}
                text={m.body}
              />
            ),
          )}
        </View>
      )}
      {state.canReply ? (
        <>
          {/* A tap only fills the field: nothing is sent before "Wyślij". */}
          {text === "" ? (
            <View accessibilityRole="toolbar" accessibilityLabel={t("coachHub.talk.quickLabel")} style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
              {QUICK.map((key) => (
                <FilterChip
                  key={key}
                  selected={false}
                  label={t(`coachHub.talk.quick.${key}`).trim()}
                  onPress={() => {
                    setText(t(`coachHub.talk.quick.${key}`));
                    input.current?.focus();
                  }}
                />
              ))}
            </View>
          ) : null}
          <Field
            inputRef={input}
            label={t("coachHub.comments.label")}
            hint={t("coachHub.comments.hint")}
            error={tooLong ? t("coachHub.comments.tooLong", { max: COMMENT_MAX_LENGTH }) : undefined}
            value={text}
            multiline
            onChangeText={(next) => {
              setText(next);
              setSendFailed(false);
            }}
            style={{ paddingVertical: space.sm }}
          />
          {sendFailed ? <ErrorText>{t("coachHub.comments.sendError")}</ErrorText> : null}
          <Button label={sending ? t("coachHub.comments.sending") : t("coachHub.comments.send")} disabled={body === null || sending} onPress={() => void send()} />
        </>
      ) : null}
    </Card>
  );
}
