"use client";

import { useEffect, useRef, useState } from "react";
import { shareMessage } from "@wydolni/core/share-message";
import { Button } from "@/components/ui/Button";

const MESSAGE_MS = 4000;

export interface PaceShareLabels {
  button: string;
  hint: string;
  copied: string;
  failed: string;
}

/**
 * „Udostępnij to tempo” na stronie /tempo/<cel>: zdanie z celem i tempem (z core) plus link do strony. Web Share,
 * a gdy go brak albo rzuci błąd — kopiowanie tekstu do schowka. Bez konta i bez zapisu; wysyła użytkownik.
 * `intro` i `url` składa serwer; etykiety przychodzą z propsów (bez `pl` w paczce klienta).
 */
export function PaceShareButton({ intro, url, labels }: { intro: string; url: string; labels: PaceShareLabels }) {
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
      if (!navigator.clipboard) throw new Error("no clipboard");
      await navigator.clipboard.writeText(msg.text);
      flash(labels.copied, false);
    } catch {
      flash(labels.failed, true);
    }
  };

  return (
    <div className="flex flex-col gap-1 print:hidden">
      <div>
        <Button type="button" variant="secondary" size="sm" onClick={onClick}>
          {labels.button}
        </Button>
      </div>
      <p className="text-sm text-muted">{labels.hint}</p>
      {message ? (
        <p role={failed ? "alert" : "status"} className={failed ? "text-sm text-bad" : "text-sm text-muted"}>
          {message}
        </p>
      ) : null}
    </div>
  );
}
