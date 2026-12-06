"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ClipboardEvent, type KeyboardEvent } from "react";
import { athleteAiAllowed, athleteContext } from "@wydolni/assistant/context";
import { AI_LIMITS, trimHistory, type ChatMessage, type ChatRequest } from "@wydolni/assistant/protocol";
import { todayLocal } from "@wydolni/core/calendar";
import { loadOwnContext } from "@wydolni/data/assistant-context";
import { createConsentsRepo, grantedFrom } from "@wydolni/data/consents";
import { createCoachRepo, type AiMessage, type AiSession, type CoachAthlete } from "@wydolni/data/coach";
import { t, tp } from "@wydolni/ui-tokens/i18n";
import { ConsentGate } from "@/components/legal/ConsentGate";
import { dayLabel, fmt } from "@/components/nutrition/format";
import { RemoveIcon, RemoveThumbButton, SmallButton } from "@/components/nutrition/ui";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Icon } from "@/components/ui/Icon";
import { prepareImage, streamChat, type ClientError } from "@/lib/ai-client";
import { setAiBudget, useAiStatus } from "@/lib/ai-status";
import { getStore } from "@/lib/data";
import { Markdown } from "./Markdown";
import { Notice } from "@/components/ui/Notice";

// Rozmowy z asystentem: lista rozmów + bieżąca rozmowa. Ten sam komponent obsługuje własne dane (`athlete` = null)
// i sesje podopiecznego. Historię trzyma warstwa danych użytkownika; serwer dostaje ją przy każdym pytaniu
// i niczego nie zapisuje. Zrzuty ekranu idą tylko z bieżącą wiadomością i nie są przechowywane.

type PendingImage = { mediaType: "image/jpeg" | "image/png" | "image/webp"; data: string; previewUrl: string };

const sessionDay = (session: AiSession) => dayLabel(todayLocal(new Date(session.created_at)), { day: "numeric", month: "short" });

function Budget() {
  const { status } = useAiStatus();
  if (!status.enabled || !status.budget) return null;
  return (
    <p className="flex flex-wrap gap-x-3 text-sm text-muted">
      <span>{t("assistant.budget", { spent: fmt(status.budget.spentPln, 2), cap: fmt(status.budget.capPln, 0) })}</span>
      {status.model ? <span className="whitespace-nowrap">{t("assistant.budgetModel", { model: status.model })}</span> : null}
    </p>
  );
}

/** Dlaczego nie można teraz pisać do asystenta (null = można). */
function useBlocked(athlete: CoachAthlete | null): { tone: "info" | "warn"; text: string } | null {
  const { status, confirmed } = useAiStatus();
  if (!confirmed) return { tone: "info", text: t("assistant.loading") };
  if (!status.visible) return { tone: "info", text: t("assistant.hidden") };
  if (!status.enabled) {
    return { tone: "warn", text: `${t("assistant.disabled.title")}. ${t(`assistant.disabled.${status.missing ?? "ledger"}`)}` };
  }
  if (athlete && !athleteAiAllowed(athlete)) return { tone: "warn", text: t("assistant.coach.consent.missing") };
  return null;
}

/** Panel rozmowy z AI — dopiero po zgodzie na funkcje AI (dane idą do dostawcy modelu, Polityka § 7a). */
export function AiWorkspace({ athlete }: { athlete: CoachAthlete | null }) {
  return (
    <ConsentGate purpose="ai_features">
      <Workspace athlete={athlete} />
    </ConsentGate>
  );
}

function Workspace({ athlete }: { athlete: CoachAthlete | null }) {
  const athleteId = athlete?.id ?? null;
  const repo = useMemo(() => createCoachRepo(getStore()), []);
  const blocked = useBlocked(athlete);

  const [sessions, setSessions] = useState<AiSession[] | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<AiMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [images, setImages] = useState<PendingImage[]>([]);
  const [busy, setBusy] = useState(false);
  const [streamed, setStreamed] = useState("");
  const [computing, setComputing] = useState(false);
  const [error, setError] = useState<ClientError | "image" | "imagesLimit" | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [removing, setRemoving] = useState<AiSession | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const sentImagesRef = useRef<PendingImage[]>([]);
  const endRef = useRef<HTMLDivElement | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    let alive = true;
    repo.listSessions(athleteId).then(
      (rows) => {
        if (!alive) return;
        setSessions(rows);
        setActiveId((current) => current ?? rows[0]?.id ?? null);
      },
      () => {
        if (!alive) return;
        setSessions([]);
        setLoadFailed(true);
      },
    );
    return () => {
      alive = false;
    };
  }, [repo, athleteId]);

  useEffect(() => {
    let alive = true;
    if (!activeId) return;
    repo.listMessages(activeId).then(
      (rows) => {
        if (alive) setMessages(rows);
      },
      () => {
        if (alive) setLoadFailed(true);
      },
    );
    return () => {
      alive = false;
    };
  }, [repo, activeId]);

  useEffect(() => {
    if (busy) endRef.current?.scrollIntoView({ block: "end" });
  }, [busy, streamed]);

  useEffect(() => () => abortRef.current?.abort(), []);

  const shown = activeId ? messages : [];

  const ask = useCallback(
    async (sessionId: string, history: AiMessage[], attached: PendingImage[]) => {
      const controller = new AbortController();
      abortRef.current = controller;
      setBusy(true);
      setError(null);
      setStreamed("");
      setComputing(false);

      const store = getStore();
      const today = todayLocal();
      const [context, instructions] = await Promise.all([
        athlete
          ? Promise.resolve(athleteContext(athlete, today))
          : createConsentsRepo(store)
              .states()
              .then((states) => loadOwnContext(store, today, { granted: grantedFrom(states) })),
        repo.instructions(),
      ]);
      const trimmed: ChatMessage[] = trimHistory(
        history.map((message) => ({ role: message.role === "assistant" ? ("assistant" as const) : ("user" as const), content: message.content })),
      );
      const last = trimmed.at(-1);
      if (last && attached.length) last.images = attached.map(({ mediaType, data }) => ({ mediaType, data }));
      const request: ChatRequest = {
        requestKey: crypto.randomUUID(),
        mode: athlete ? "athlete" : "assistant",
        context: context.slice(0, AI_LIMITS.maxContextChars),
        instructions,
        messages: trimmed,
      };

      let text = "";
      let failed = false;
      for await (const event of streamChat(request, controller.signal)) {
        if (event.type === "text") {
          text += event.text;
          setStreamed(text);
          setComputing(false);
        } else if (event.type === "tool") {
          setComputing(true);
        } else if (event.type === "error") {
          failed = true;
          setError(event.code);
        } else {
          setAiBudget(event.budget);
        }
      }

      // Częściową odpowiedź też zapisujemy — użytkownik ją widział i może się do niej odnieść.
      if (text.trim()) {
        const reply = await repo.addMessage(sessionId, "assistant", text.trim());
        setMessages([...history, reply]);
      }
      if (!failed) sentImagesRef.current = [];
      setStreamed("");
      setComputing(false);
      setBusy(false);
    },
    [athlete, repo],
  );

  async function send() {
    const text = draft.trim();
    if (!text || busy || blocked || text.length > AI_LIMITS.maxUserMessageChars) return;
    let sessionId = activeId;
    let history = shown;
    if (!sessionId) {
      const session = await repo.startSession(athleteId, text);
      sessionId = session.id;
      history = [];
      setSessions((rows) => [session, ...(rows ?? [])]);
      setActiveId(session.id);
    }
    const saved = await repo.addMessage(sessionId, "user", text, images.length);
    history = [...history, saved];
    setMessages(history);
    setDraft("");
    const attached = images;
    sentImagesRef.current = attached;
    setImages([]);
    await ask(sessionId, history, attached);
    for (const image of attached) URL.revokeObjectURL(image.previewUrl);
  }

  async function addFiles(files: Iterable<Blob>) {
    const list = [...files].filter((file) => file.type.startsWith("image/"));
    if (list.length === 0) return;
    if (images.length + list.length > AI_LIMITS.maxImages) {
      setError("imagesLimit");
      return;
    }
    const prepared = await Promise.all(list.map((file) => prepareImage(file)));
    const ok = prepared.filter((image): image is NonNullable<typeof image> => image !== null);
    setError(ok.length < prepared.length ? "image" : null);
    if (ok.length) setImages((current) => [...current, ...ok]);
  }

  function onPaste(event: ClipboardEvent<HTMLTextAreaElement>) {
    const files = [...event.clipboardData.files];
    if (files.some((file) => file.type.startsWith("image/"))) {
      event.preventDefault();
      void addFiles(files);
    }
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      void send();
    }
  }

  function startNew() {
    if (busy) return;
    setActiveId(null);
    setMessages([]);
    setError(null);
  }

  async function removeSession(session: AiSession) {
    await repo.removeSession(session.id);
    const rest = (sessions ?? []).filter((row) => row.id !== session.id);
    setSessions(rest);
    if (activeId === session.id) {
      setActiveId(rest[0]?.id ?? null);
      setMessages([]);
    }
  }

  const lastIsUser = shown.at(-1)?.role === "user";
  const canRetry = !busy && !blocked && lastIsUser && activeId !== null && error !== null && error !== "image" && error !== "imagesLimit";
  const tooLong = draft.trim().length > AI_LIMITS.maxUserMessageChars;
  const errorText =
    error === null
      ? null
      : error === "image"
        ? t("assistant.chat.imageFailed")
        : error === "imagesLimit"
          ? t("assistant.chat.imagesLimit", { max: AI_LIMITS.maxImages })
          : t(`assistant.errors.${error}`);

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4 wide:grid-cols-[15rem_minmax(0,1fr)] wide:items-start">
      <Card className="flex min-w-0 flex-col gap-3 !p-3" aria-label={t("assistant.sessions.title")}>
        <div className="flex items-center justify-between gap-2">
          <h2 className="px-1 text-sm font-semibold text-ink">{t("assistant.sessions.title")}</h2>
          <Button variant="secondary" size="sm" onClick={startNew} disabled={busy || activeId === null}>
            <Icon name="plus" size={16} />
            {t("assistant.sessions.new")}
          </Button>
        </div>
        {sessions === null ? (
          <p className="px-1 text-sm text-muted">{t("assistant.loading")}</p>
        ) : sessions.length === 0 ? (
          <p className="px-1 text-sm text-muted">{t("assistant.sessions.empty")}</p>
        ) : (
          <ul className="flex max-h-56 flex-col gap-0.5 overflow-y-auto wide:max-h-[60dvh]">
            {sessions.map((session) => {
              const active = session.id === activeId;
              return (
                <li key={session.id} className="flex min-w-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={() => !busy && setActiveId(session.id)}
                    aria-current={active ? "true" : undefined}
                    className={[
                      "flex min-h-10 min-w-0 flex-1 flex-col justify-center rounded-control px-2 py-1 text-left pointer-coarse:min-h-11",
                      active ? "bg-accent-soft text-accent" : "text-ink hover:bg-lane",
                    ].join(" ")}
                  >
                    <span className={["truncate text-sm", active ? "font-semibold" : "font-medium"].join(" ")}>{session.title}</span>
                    <span className="text-xs text-muted">{sessionDay(session)}</span>
                  </button>
                  <SmallButton aria-label={t("assistant.sessions.remove")} title={t("assistant.sessions.remove")} onClick={() => !busy && setRemoving(session)}>
                    <RemoveIcon />
                  </SmallButton>
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      <Card className="flex min-w-0 flex-col gap-4">
        <div className="flex min-h-[30dvh] flex-col gap-4" aria-live="polite">
          {shown.length === 0 && !busy ? (
            <p className="m-auto max-w-prose py-8 text-center text-sm text-muted">
              {athlete ? t("assistant.chat.emptyAthlete") : t("assistant.chat.empty")}
            </p>
          ) : null}
          {shown.map((message) =>
            message.role === "user" ? (
              <div key={message.id} className="flex flex-col items-end gap-1">
                <span className="sr-only">{t("assistant.chat.you")}</span>
                <p className="max-w-[88%] rounded-card bg-lane px-3 py-2 text-md break-words whitespace-pre-wrap text-ink">{message.content}</p>
                {message.attachments > 0 ? (
                  <span className="flex items-center gap-1 text-xs text-muted">
                    <Icon name="image" size={14} />
                    {tp("assistant.chat.images", message.attachments)}
                  </span>
                ) : null}
              </div>
            ) : (
              <div key={message.id} className="flex min-w-0 flex-col gap-1">
                <span className="sr-only">{t("assistant.chat.assistant")}</span>
                <Markdown text={message.content} />
              </div>
            ),
          )}
          {busy ? (
            <div className="flex min-w-0 flex-col gap-2">
              {streamed ? <Markdown text={streamed} /> : null}
              {computing || !streamed ? (
                <p role="status" className="text-sm text-muted">
                  {computing ? t("assistant.chat.computing") : t("assistant.chat.thinking")}
                </p>
              ) : null}
            </div>
          ) : null}
          <div ref={endRef} />
        </div>

        {errorText ? (
          <Notice tone="bad">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span>{errorText}</span>
              {canRetry ? (
                <Button variant="secondary" size="sm" onClick={() => activeId && void ask(activeId, shown, sentImagesRef.current)}>
                  {t("assistant.chat.retry")}
                </Button>
              ) : null}
            </div>
          </Notice>
        ) : null}

        {loadFailed ? (
          <Notice tone="bad">
            {t("assistant.loadFailed")}
          </Notice>
        ) : blocked ? (
          <Notice tone={blocked.tone}>{blocked.text}</Notice>
        ) : (
          <form
            className="flex flex-col gap-2 border-t border-line pt-3"
            onSubmit={(event) => {
              event.preventDefault();
              void send();
            }}
          >
            {images.length ? (
              <ul className="flex flex-wrap gap-2">
                {images.map((image, index) => (
                  <li key={image.previewUrl} className="relative">
                    {/* eslint-disable-next-line @next/next/no-img-element -- podgląd lokalnego pliku (blob:), nie zasób strony */}
                    <img src={image.previewUrl} alt="" className="size-16 rounded-control border border-line object-cover" />
                    <RemoveThumbButton
 label={t("assistant.chat.removeImage")}
 onClick={() => {
                        URL.revokeObjectURL(image.previewUrl);
                        setImages((current) => current.filter((_, i) => i !== index));
                      }}
 />
                  </li>
                ))}
              </ul>
            ) : null}
            <label className="sr-only" htmlFor="assistant-message">
              {athlete ? t("assistant.chat.placeholderAthlete") : t("assistant.chat.placeholder")}
            </label>
            <textarea
              id="assistant-message"
              rows={3}
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              onPaste={onPaste}
              onKeyDown={onKeyDown}
              disabled={busy}
              aria-invalid={tooLong ? true : undefined}
              aria-describedby={tooLong ? "assistant-message-limit" : undefined}
              placeholder={athlete ? t("assistant.chat.placeholderAthlete") : t("assistant.chat.placeholder")}
              className={[
                "max-h-[40dvh] min-h-20 w-full resize-y rounded-control border bg-surface px-3 py-2 text-md text-ink placeholder:text-muted",
                "focus-visible:border-accent focus-visible:outline-offset-0 disabled:bg-zebra",
                tooLong ? "border-bad" : "border-line",
              ].join(" ")}
            />
            {tooLong ? (
              <p id="assistant-message-limit" className="text-sm text-bad">{t("assistant.chat.tooLong", { count: draft.trim().length, max: AI_LIMITS.maxUserMessageChars })}</p>
            ) : null}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  multiple
                  hidden
                  onChange={(event) => {
                    void addFiles(event.target.files ?? []);
                    event.target.value = "";
                  }}
                />
                <Button variant="ghost" size="sm" onClick={() => fileRef.current?.click()} disabled={busy || images.length >= AI_LIMITS.maxImages}>
                  <Icon name="image" size={18} />
                  {t("assistant.chat.attach")}
                </Button>
              </div>
              {busy ? (
                <Button variant="secondary" onClick={() => abortRef.current?.abort()}>
                  {t("assistant.chat.stop")}
                </Button>
              ) : (
                <Button type="submit" disabled={!draft.trim() || tooLong}>
                  <Icon name="send" size={18} />
                  {t("assistant.chat.send")}
                </Button>
              )}
            </div>
            <p className="text-xs text-muted">
              {t("assistant.chat.sendHint")} {images.length ? t("assistant.chat.imagesNotStored") : ""}
            </p>
          </form>
        )}
        <Budget />
      </Card>
      <ConfirmDialog
        open={removing !== null}
        message={t("assistant.sessions.removeConfirm")}
        onCancel={() => setRemoving(null)}
        onConfirm={() => {
          const session = removing;
          setRemoving(null);
          if (session && !busy) void removeSession(session);
        }}
      />
    </div>
  );
}
