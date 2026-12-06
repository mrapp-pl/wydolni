"use client";

import { useId, useState } from "react";
import { useRouter } from "next/navigation";
import { exportAllData, exportFileName, serializeExport } from "@wydolni/data/account";
import { deleteAccount, DELETE_ACCOUNT_CONFIRMATION } from "@wydolni/data/account-remote";
import { heldCount } from "@wydolni/data/migrate";
import { t } from "@wydolni/ui-tokens/i18n";
import { clearOfflineCache } from "@/components/pwa/ServiceWorker";
import { markAccountDeleted } from "@/components/auth/AccountGate";
import { MigrationCard } from "@/components/auth/MigrationCard";
import { usePendingMigration } from "@/components/auth/usePendingMigration";
import { SectionTitle } from "@/components/plan/ui";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Field } from "@/components/ui/Field";
import { useAccount } from "@/lib/account";
import { getStore } from "@/lib/data";
import { browserClient } from "@/lib/supabase/client";
import { Notice } from "@/components/ui/Notice";

type Message = { area: "export" | "delete"; tone: "ok" | "warn"; text: string } | null;

const confirmed = (value: string) => value.trim().toLocaleUpperCase("pl") === DELETE_ACCOUNT_CONFIRMATION;

/** Plik JSON do pobrania w przeglądarce. */
function downloadJson(name: string, content: string) {
  const url = URL.createObjectURL(new Blob([content], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Ustawienia → Konto: stan logowania, wylogowanie, kopia danych konta, przeniesienie z urządzenia, usunięcie konta. */
export function AccountSection() {
  const router = useRouter();
  const account = useAccount();
  const titleId = useId();
  const [message, setMessage] = useState<Message>(null);
  const [confirming, setConfirming] = useState(false);
  const [word, setWord] = useState("");
  const [busy, setBusy] = useState(false);
  const userId = account.status === "signedIn" ? account.userId : null;
  const { pending: found, clear } = usePendingMigration(userId);
  // W Ustawieniach karta zostaje także po przeniesieniu, gdy w urządzeniu czekają wpisy bez zgody na koncie.
  const pending = found && (found.total > 0 || heldCount(found.heldForConsent) > 0) ? found : null;

  async function signOut() {
    await browserClient()?.auth.signOut();
    // Kopie stron w pamięci telefonu znikają razem z sesją (wspólne urządzenie).
    await clearOfflineCache();
    router.push("/app");
  }

  async function exportAccount() {
    try {
      const data = await exportAllData(getStore(), { source: "active" });
      const file = exportFileName(data);
      downloadJson(file, serializeExport(data));
      setMessage({ area: "export", tone: "ok", text: t("settings.data.export.done", { file }) });
    } catch {
      setMessage({ area: "export", tone: "warn", text: t("settings.data.export.error") });
    }
  }

  async function remove() {
    const client = browserClient();
    if (!client || !confirmed(word)) return;
    setBusy(true);
    try {
      await deleteAccount(client);
      await clearOfflineCache();
      setConfirming(false);
      setWord("");
      setMessage({ area: "delete", tone: "ok", text: t("auth.account.delete.done") });
      // Komunikat pokaże bramka na /app (ten ekran zaraz zniknie).
      markAccountDeleted();
      router.push("/app");
    } catch {
      setMessage({ area: "delete", tone: "warn", text: t("auth.account.delete.error") });
    } finally {
      setBusy(false);
    }
  }

  const notice = (area: "export" | "delete") =>
    message?.area === area ? (
      <div role="status">
        <Notice tone={message.tone}>{message.text}</Notice>
      </div>
    ) : null;

  return (
    <Card aria-labelledby={titleId} className="flex flex-col gap-5" data-testid="account-section">
      <div id={titleId}>
        <SectionTitle>{t("auth.account.title")}</SectionTitle>
      </div>

      {account.status === "disabled" ? <p className="max-w-prose text-md text-muted">{t("auth.soon.lead")}</p> : null}

      {account.status === "signedOut" ? (
        <>
          <p className="max-w-prose text-md text-muted">{t("auth.account.localLead")}</p>
          <ButtonLink href="/logowanie" variant="secondary" className="self-start">
            {t("auth.account.login")}
          </ButtonLink>
        </>
      ) : null}

      {account.status === "signedIn" ? (
        <>
          <div className="flex flex-col gap-1">
            <p className="text-md font-semibold text-ink">{t("auth.account.signedInAs", { email: account.email ?? "" })}</p>
            <p className="max-w-prose text-md text-muted">{t("auth.account.signedInLead")}</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Button variant="secondary" onClick={exportAccount}>
              {t("auth.account.export.action")}
            </Button>
            <Button variant="secondary" onClick={signOut}>
              {t("auth.account.signOut")}
            </Button>
          </div>

          {pending ? <MigrationCard embedded pending={pending} onDismissed={clear} /> : null}

          {notice("export")}

          <div className="flex flex-col gap-3 border-t border-line pt-5">
            <h3 className="text-md font-semibold text-ink">{t("auth.account.delete.title")}</h3>
            <p className="max-w-prose text-md text-muted">{t("auth.account.delete.lead")}</p>
            {confirming ? (
              <form
                className="flex flex-col gap-3"
                onSubmit={(e) => {
                  e.preventDefault();
                  void remove();
                }}
              >
                <Field
                  label={t("auth.account.delete.confirmLabel")}
                  value={word}
                  autoComplete="off"
                  autoCapitalize="characters"
                  spellCheck={false}
                  autoFocus
                  onChange={(e) => setWord(e.target.value)}
                  error={word.trim() !== "" && !confirmed(word) && word.trim().length >= 4 ? t("settings.data.delete.confirmError") : undefined}
                />
                <div className="flex flex-wrap gap-3">
                  <Button type="submit" variant="danger" className="border border-bad" disabled={!confirmed(word) || busy}>
                    {t("auth.account.delete.confirmAction")}
                  </Button>
                  <Button variant="secondary" onClick={exportAccount}>
                    {t("settings.data.delete.alertExportFirst")}
                  </Button>
                  <Button
                    variant="ghost"
                    onClick={() => {
                      setConfirming(false);
                      setWord("");
                    }}
                  >
                    {t("auth.account.delete.cancel")}
                  </Button>
                </div>
              </form>
            ) : (
              <Button variant="danger" className="self-start border border-bad" onClick={() => {
                  setConfirming(true);
                  setMessage(null);
                }}>
                {t("auth.account.delete.action")}
              </Button>
            )}
            {notice("delete")}
          </div>
        </>
      ) : null}
    </Card>
  );
}
