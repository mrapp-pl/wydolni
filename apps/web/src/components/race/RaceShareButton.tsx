"use client";

import { useEffect, useRef, useState } from "react";
import { shareMessage } from "@wydolni/core/share-message";
import { createScopedT, type ScopedMessages } from "@wydolni/ui-tokens/i18n/scoped-client";
import { Button } from "@/components/ui/Button";

const MESSAGE_MS = 4000;

/**
 * „Biegniemy razem?” na stronie startu (#1159): wysyła znajomym link do publicznego wpisu (nazwa, termin, miejsce,
 * dystanse). Bez konta i bez zapisu; udostępnia sam użytkownik (Web Share albo kopiowanie linku).
 * `messages` = pickMessages(["starty.detail"]); `intro` — gotowe zdanie (data sformatowana na serwerze).
 */
export function RaceShareButton({ url, intro, messages }: { url: string; intro: string; messages: ScopedMessages }) {
  const t = createScopedT(messages);
  const [message, setMessage] = useState("");
  const [failed, setFailed] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const flash = (text: string, isError: boolean) => {
    setMessage(text);
    setFailed(isError);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setMessage(""), MESSAGE_MS);
  };

  const onClick = async () => {
    const msg = shareMessage(intro, url);
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ text: msg.text });
        return;
      } catch (error) {
        if (error instanceof Error && error.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(msg.text);
      flash(t("starty.detail.shareCopied"), false);
    } catch {
      flash(t("starty.detail.shareFailed"), true);
    }
  };

  return (
    <div className="flex flex-col gap-1 print:hidden">
      <Button variant="secondary" onClick={onClick}>
        {t("starty.detail.shareButton")}
      </Button>
      <p className="text-sm text-muted">{t("starty.detail.shareHint")}</p>
      {message ? (
        <p role={failed ? "alert" : "status"} className={failed ? "text-sm text-bad" : "text-sm text-muted"}>
          {message}
        </p>
      ) : null}
    </div>
  );
}
