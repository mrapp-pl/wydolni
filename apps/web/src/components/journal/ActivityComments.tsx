"use client";

import { useCallback, useEffect, useId, useMemo, useState } from "react";
import { COMMENT_MAX_LENGTH, commentAuthor, commentBody, lastCommentAt, linkifyComment } from "@wydolni/core/activity-comments";
import { warsawLocalDate, warsawLocalTime } from "@wydolni/core/activity-model";
import { formatDayLabel } from "@wydolni/core/calendar";
import { createActivityCommentsRepo, type ActivityComment } from "@wydolni/data/activity-comments";
import { hasActivityCoach } from "@wydolni/data/coach-athletes";
import { t } from "@wydolni/ui-tokens/i18n";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { SectionTitle } from "@/components/ui/SectionTitle";
import { useSave } from "@/components/ui/useSave";
import { markCommentsSeen, readSeenComments } from "@/lib/comments-seen";
import { browserClient } from "@/lib/supabase/client";
import { TextAreaField } from "./controls";

// Private athlete ↔ coach thread under one activity (public.comments, activity_id). Plain text with safe https links
// (videos, shared analyses); no uploads. Needs an account: in local mode (no Supabase) nothing is shown.
// The athlete sees the thread only when a coach with the `activities` permission exists or comments are already there.

type Ready = {
  viewerId: string;
  athleteId: string;
  comments: ActivityComment[];
  /** "seen" mark from before this visit — comments after it get the "Nowy" marker while the view is open */
  seenBefore: string | null;
  /** athlete without an activities coach and no comments: nothing to talk about, the card stays hidden */
  hidden: boolean;
};

type State = { kind: "loading" } | { kind: "off" } | { kind: "error" } | ({ kind: "ok" } & Ready);

function commentTime(iso: string): string {
  return `${formatDayLabel(warsawLocalDate(iso), "dayMonthShort")}, ${warsawLocalTime(iso)}`;
}

/** Comment body: text with https links opened in a new tab (never followed by search engines, no referrer). */
export function CommentText({ body }: { body: string }) {
  return (
    <p className="whitespace-pre-line break-words text-md text-ink">
      {linkifyComment(body).map((part, i) =>
        part.kind === "link" ? (
          <a key={i} href={part.href} target="_blank" rel="noopener noreferrer nofollow" className="font-medium text-accent underline underline-offset-2 hover:text-ink">
            {part.text}
            <span className="sr-only"> {t("common.newTab")}</span>
          </a>
        ) : (
          <span key={i}>{part.text}</span>
        ),
      )}
    </p>
  );
}

/**
 * @param athleteId the athlete who owns the activity; null = the signed-in user is the athlete
 * @param athleteName the athlete's name for the coach's view (empty = "Podopieczny")
 */
export function ActivityComments({ activityId, athleteId, athleteName = "" }: { activityId: string; athleteId: string | null; athleteName?: string }) {
  const client = useMemo(() => browserClient(), []);
  const repo = useMemo(() => (client ? createActivityCommentsRepo(client) : null), [client]);
  const [state, setState] = useState<State>({ kind: "loading" });
  const [tick, setTick] = useState(0);
  const [text, setText] = useState("");
  const [sentNote, setSentNote] = useState<string | null>(null);
  const send = useSave();
  const remove = useSave();
  const titleId = useId();

  useEffect(() => {
    // Local mode (no Supabase): nothing to load, the card is not drawn (see the render below).
    if (!client || !repo) return;
    let alive = true;
    void (async (): Promise<State> => {
      const { data } = await client.auth.getSession();
      const viewerId = data.session?.user.id;
      if (!viewerId) return { kind: "off" };
      const owner = athleteId ?? viewerId;
      const [list, coached] = await Promise.all([repo.list(activityId), athleteId === null ? hasActivityCoach(client, viewerId) : Promise.resolve(true)]);
      if (!list.ok) return list.reason === "no_access" ? { kind: "off" } : { kind: "error" };
      const seenBefore = readSeenComments()[activityId] ?? null;
      markCommentsSeen(activityId, lastCommentAt(list.data));
      return { kind: "ok", viewerId, athleteId: owner, comments: list.data, seenBefore, hidden: !coached && list.data.length === 0 };
    })().then(
      (next) => {
        if (alive) setState(next);
      },
      () => {
        if (alive) setState({ kind: "error" });
      },
    );
    return () => {
      alive = false;
    };
  }, [client, repo, activityId, athleteId, tick]);

  const retry = useCallback(() => {
    setState({ kind: "loading" });
    setTick((n) => n + 1);
  }, []);

  if (!repo || state.kind === "off" || (state.kind === "ok" && state.hidden)) return null;
  const isCoach = athleteId !== null;
  const title = isCoach ? t("coachHub.comments.titleCoach") : t("coachHub.comments.titleAthlete");

  if (state.kind !== "ok") {
    return (
      <Card className="flex flex-col gap-3" aria-labelledby={titleId}>
        <SectionTitle id={titleId} size="lg">{title}</SectionTitle>
        {state.kind === "loading" ? (
          <p className="text-md text-muted">{t("coachHub.comments.loading")}</p>
        ) : (
          <div className="flex flex-wrap items-center gap-3">
            <p role="alert" className="text-md text-ink">{t("coachHub.comments.loadError")}</p>
            <Button size="sm" variant="secondary" onClick={retry}>{t("coachHub.comments.retry")}</Button>
          </div>
        )}
      </Card>
    );
  }

  const ready = state;
  const label = (authorId: string) => {
    const who = commentAuthor(authorId, ready.viewerId, ready.athleteId);
    if (who === "self") return t("coachHub.comments.you");
    if (who === "coach") return t("coachHub.comments.coach");
    return athleteName.trim() || t("coachHub.comments.athlete");
  };
  const body = commentBody(text);
  const tooLong = text.trim().length > COMMENT_MAX_LENGTH;

  async function submit() {
    if (!repo || body === null) return;
    setSentNote(null);
    await send.run(async () => {
      const res = await repo.add(activityId, ready.viewerId, body);
      if (!res.ok) throw new Error(res.reason);
      setState({ ...ready, comments: [...ready.comments, res.data] });
      markCommentsSeen(activityId, res.data.createdAt);
      setText("");
      setSentNote(t("coachHub.comments.sent"));
    });
  }

  async function removeOne(id: string) {
    if (!repo) return;
    await remove.run(async () => {
      const res = await repo.remove(id, ready.viewerId);
      if (!res.ok) throw new Error(res.reason);
      setState({ ...ready, comments: ready.comments.filter((c) => c.id !== id) });
    });
  }

  return (
    <Card className="flex flex-col gap-4" aria-labelledby={titleId}>
      <SectionTitle id={titleId} size="lg" note={t("coachHub.comments.privacy")}>{title}</SectionTitle>
      {ready.comments.length === 0 ? (
        <p className="text-md text-muted">{t("coachHub.comments.empty")}</p>
      ) : (
        <ol aria-label={t("coachHub.comments.list")} className="flex flex-col gap-3">
          {ready.comments.map((c) => {
            const mine = c.authorId === ready.viewerId;
            const fresh = !mine && (ready.seenBefore === null || c.createdAt > ready.seenBefore);
            return (
              <li key={c.id} className={["flex flex-col gap-1 rounded-control border border-line p-3", mine ? "bg-lane" : "bg-surface"].join(" ")}>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="text-sm font-semibold text-ink">{label(c.authorId)}</span>
                  <span className="font-numeric text-sm text-muted">{commentTime(c.createdAt)}</span>
                  {c.editedAt ? <span className="text-sm text-muted">· {t("coachHub.comments.edited")}</span> : null}
                  {fresh ? <Badge size="xs" tone="accent">{t("coachHub.comments.newMarker")}</Badge> : null}
                </div>
                <CommentText body={c.body} />
                {mine ? (
                  <Button
                    size="sm"
                    variant="ghost"
                    className="self-start"
                    aria-label={t("coachHub.comments.removeLabel", { time: commentTime(c.createdAt) })}
                    onClick={() => void removeOne(c.id)}
                  >
                    {t("coachHub.comments.remove")}
                  </Button>
                ) : null}
              </li>
            );
          })}
        </ol>
      )}
      {remove.error ? <p role="alert" className="text-sm text-bad">{t("coachHub.comments.removeError")}</p> : null}
      <form
        className="flex flex-col gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <TextAreaField
          label={t("coachHub.comments.label")}
          value={text}
          maxLength={COMMENT_MAX_LENGTH}
          onChange={(event) => {
            setText(event.currentTarget.value);
            setSentNote(null);
          }}
        />
        <p className="text-sm text-muted">{tooLong ? t("coachHub.comments.tooLong", { max: COMMENT_MAX_LENGTH }) : t("coachHub.comments.hint")}</p>
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" disabled={body === null || send.busy}>
            {send.busy ? t("coachHub.comments.sending") : t("coachHub.comments.send")}
          </Button>
          {send.error ? (
            <p role="alert" className="text-sm text-bad">{t("coachHub.comments.sendError")}</p>
          ) : (
            <p className="text-sm text-muted" aria-live="polite">{sentNote}</p>
          )}
        </div>
      </form>
    </Card>
  );
}
