"use client";

import { useEffect, useRef, useState } from "react";
import { shareChannelUrl, shareMessage, type ShareChannel } from "@wydolni/core/share-message";
import { sharePreviewPath } from "@wydolni/core/share-preview";
import { decodeCalcState, encodeCalcState, type CalcState, type CalcStateId } from "@wydolni/core/calc-state";
import { t } from "@wydolni/ui-tokens/i18n";
import { Button } from "@/components/ui/Button";

/**
 * Odtwarza stan kalkulatora z adresu (?a=b…) po zamontowaniu. Złe parametry → wartości domyślne
 * (decodeCalcState), a bez żadnego przyjętego pola nic się nie zmienia. Czytamy `window.location`
 * w efekcie, żeby strona kalkulatora została w pełni statyczna (bez Suspense).
 */
export function useLinkState(id: CalcStateId, apply: (state: CalcState) => void) {
  const applyRef = useRef(apply);
  useEffect(() => {
    applyRef.current = apply;
  });
  useEffect(() => {
    const { state, accepted } = decodeCalcState(id, new URLSearchParams(window.location.search));
    if (accepted > 0) applyRef.current(state);
  }, [id]);
}

/** Segment kalkulatora z adresu strony: /kalkulatory/<slug> albo /app/kalkulatory/<slug>; inaczej null. */
export function calcSlugFromPath(pathname: string): string | null {
  return /^(?:\/app)?\/kalkulatory\/([^/]+)\/?$/.exec(pathname)?.[1] ?? null;
}

/**
 * Link do wysłania znajomym. Kalkulatory z kartą PNG dostają link podglądu /w/<slug>?<stan> (komunikator pokaże
 * wynik na obrazku, człowiek trafia na kalkulator); pozostałe — adres strony z bieżącym stanem (bez pól domyślnych → sam adres).
 */
export function shareUrlFor(
  loc: { origin: string; pathname: string },
  id: CalcStateId,
  state: Readonly<Record<string, string | undefined>>,
): string {
  const slug = calcSlugFromPath(loc.pathname);
  const preview = slug ? sharePreviewPath(slug, state) : null;
  if (preview) return `${loc.origin}${preview}`;
  const query = encodeCalcState(id, state);
  return `${loc.origin}${loc.pathname}${query ? `?${query}` : ""}`;
}

/** Link do tej strony z bieżącym stanem kalkulatora (patrz `shareUrlFor`). */
export function shareUrl(id: CalcStateId, state: Readonly<Record<string, string | undefined>>): string {
  return shareUrlFor(window.location, id, state);
}

/** Adres pustego kalkulatora (sam adres strony, bez stanu i bez wyniku) — do polecania narzędzia bez pokazywania swoich danych. */
export function emptyCalcUrl(loc: { origin: string; pathname: string }): string {
  return `${loc.origin}${loc.pathname}`;
}

export type ShareOutcome = "shared" | "copied" | "cancelled" | "failed";

/** Po tylu ms komunikat o kopiowaniu/błędzie znika. */
export const SHARE_MESSAGE_MS = 4000;

type ShareNavigator = {
  share?: (data: { title: string; url: string }) => Promise<void>;
  clipboard?: { writeText: (text: string) => Promise<void> };
};

/**
 * Web Share, a gdy go brak albo rzuci błąd (np. NotAllowedError) — awaryjnie kopiowanie linku do schowka.
 * Anulowanie okna udostępniania (AbortError) nie jest błędem i nie kopiuje.
 */
export async function shareLink(nav: ShareNavigator, title: string, url: string): Promise<ShareOutcome> {
  if (typeof nav.share === "function") {
    try {
      await nav.share({ title, url });
      return "shared";
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") return "cancelled";
    }
  }
  try {
    if (!nav.clipboard) return "failed";
    await nav.clipboard.writeText(url);
    return "copied";
  } catch {
    return "failed";
  }
}

/** „Udostępnij wynik”: Web Share, a gdy go brak (lub użytkownik używa komputera) — kopiowanie linku. */
export function ShareResult({ id, state }: { id: CalcStateId; state: Readonly<Record<string, string | undefined>> }) {
  const [message, setMessage] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const share = async () => {
    const outcome = await shareLink(navigator, t("calc.common.shareText"), shareUrl(id, state));
    if (outcome === "shared" || outcome === "cancelled") return;
    setMessage(t(outcome === "copied" ? "calc.common.shareCopied" : "calc.common.shareFailed"));
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setMessage(""), SHARE_MESSAGE_MS);
  };

  const recommend = async () => {
    const outcome = await shareLink(navigator, t("calc.common.recommendText"), emptyCalcUrl(window.location));
    if (outcome === "shared" || outcome === "cancelled") return;
    setMessage(t(outcome === "copied" ? "calc.common.shareCopied" : "calc.common.shareFailed"));
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setMessage(""), SHARE_MESSAGE_MS);
  };

  return (
    <div className="flex flex-wrap items-center gap-3 print:hidden">
      <Button type="button" variant="secondary" size="sm" onClick={share}>
        {t("calc.common.share")}
      </Button>
      <Button type="button" variant="ghost" size="sm" onClick={recommend}>
        {t("calc.common.recommend")}
      </Button>
      {message ? (
        <span role="status" className="text-sm text-muted">
          {message}
        </span>
      ) : null}
      <ShareChannels id={id} state={state} />
    </div>
  );
}

const CHANNELS: readonly ShareChannel[] = ["whatsapp", "sms", "email"];

/** Linki „WhatsApp / SMS / E-mail” z gotową wiadomością; adres liczymy dopiero po kliknięciu (bez window przy renderze). */
function ShareChannels({ id, state }: { id: CalcStateId; state: Readonly<Record<string, string | undefined>> }) {
  const open = (channel: ShareChannel) => {
    const link = shareChannelUrl(channel, shareMessage(t("calc.common.shareText"), shareUrl(id, state)));
    if (channel === "whatsapp") window.open(link, "_blank", "noopener,noreferrer");
    else window.location.assign(link);
  };
  return (
    <>
      {CHANNELS.map((c) => (
        <Button key={c} type="button" variant="ghost" size="sm" onClick={() => open(c)}>
          {t(`calc.common.shareVia.${c}`)}
        </Button>
      ))}
    </>
  );
}
