"use client";

import { useEffect, useState } from "react";
import { RESEND_COOLDOWN_SECONDS, resendSecondsLeft } from "@wydolni/core/account";
import { t } from "@wydolni/ui-tokens/i18n";

import { Button } from "@/components/ui/Button";
import { Notice } from "@/components/ui/Notice";

/**
 * Ekran po wysłaniu linku z e-maila (rejestracja, reset hasła, logowanie linkiem): komunikat z adresem,
 * wskazówka o spamie, „Zmień adres” (literówka) i — gdy podano `onResend` — „Wyślij ponownie” po 60 s.
 */
export function CheckInbox({
  message,
  onChangeAddress,
  onResend,
}: {
  message: string;
  onChangeAddress: () => void;
  onResend?: () => Promise<void> | void;
}) {
  const [sentAt, setSentAt] = useState(() => Date.now());
  const [left, setLeft] = useState(RESEND_COOLDOWN_SECONDS);
  const [resent, setResent] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!onResend) return;
    const tick = () => setLeft(resendSecondsLeft(sentAt, Date.now()));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [sentAt, onResend]);

  async function resend() {
    if (!onResend || busy || left > 0) return;
    setBusy(true);
    try {
      await onResend();
      setSentAt(Date.now());
      setLeft(RESEND_COOLDOWN_SECONDS);
      setResent(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div role="status">
        <Notice tone="ok">{message}</Notice>
        {resent ? <p className="mt-2 text-md text-muted">{t("auth.checkInbox.resent")}</p> : null}
      </div>
      <p className="text-md text-muted">{t("auth.checkInbox.spam")}</p>
      <div className="flex flex-wrap gap-2">
        {onResend ? (
          <Button variant="secondary" disabled={busy || left > 0} onClick={resend}>
            {left > 0 ? t("auth.checkInbox.resendWait", { seconds: String(left) }) : t("auth.checkInbox.resend")}
          </Button>
        ) : null}
        <Button variant="ghost" onClick={onChangeAddress}>
          {t("auth.checkInbox.changeAddress")}
        </Button>
      </div>
    </div>
  );
}
