import { useEffect, useState } from "react";
import { Alert, View } from "react-native";
import { router } from "expo-router";
import { deleteAccount } from "@wydolni/data/account-remote";
import { dismissMigration, heldCount, migrateDeviceToAccount, pendingMigration, type PendingMigration } from "@wydolni/data/migrate";
import { activeBackend } from "@wydolni/data/remote";
import { space } from "@wydolni/ui-tokens";
import { t, tp } from "@wydolni/ui-tokens/i18n";
import { FormMessage, type Message } from "@/components/auth/parts";
import { AppText } from "@/components/ui/AppText";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { useAccount } from "@/lib/account";
import { store } from "@/lib/data";
import { supabase } from "@/lib/supabase";
import { shareExport } from "./exportFile";

/** Ustawienia → Konto: logowanie, wylogowanie, kopia danych konta, przeniesienie danych z telefonu, usunięcie konta. */
export function AccountSettings() {
  const account = useAccount();
  const [pending, setPending] = useState<PendingMigration | null>(null);
  const [progress, setProgress] = useState<string | null>(null);
  const [message, setMessage] = useState<Message>(null);
  const [busy, setBusy] = useState(false);
  const userId = account.status === "signedIn" ? account.userId : null;

  useEffect(() => {
    if (!userId) return;
    let alive = true;
    activeBackend(store)
      .then((backend) => (backend ? pendingMigration(store, backend) : null))
      .then((found) => {
        if (alive) setPending(found && found.total > 0 ? found : null);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [userId]);

  async function migrate() {
    const backend = await activeBackend(store);
    if (!backend || !pending) return;
    setBusy(true);
    setMessage(null);
    try {
      const result = await migrateDeviceToAccount(store, backend, {
        onProgress: (done, total) => setProgress(t("auth.account.migrate.progress", { done, total })),
      });
      setPending(null);
      setMessage({
        tone: "ok",
        text: [t("auth.account.migrate.done"), result.skipped > 0 ? tp("auth.account.migrate.skipped", result.skipped) : ""].join(" ").trim(),
      });
    } catch {
      setMessage({ tone: "bad", text: t("auth.account.migrate.error") });
    } finally {
      setProgress(null);
      setBusy(false);
    }
  }

  async function dismiss() {
    const backend = await activeBackend(store);
    if (backend) await dismissMigration(store, backend);
    setPending(null);
  }

  async function exportAccount() {
    const result = await shareExport("active");
    if (result.kind === "shared") setMessage({ tone: "ok", text: t("settings.data.export.done", { file: result.file }) });
    else if (result.kind === "unavailable") setMessage({ tone: "bad", text: t("settings.data.export.shareUnavailable") });
    else setMessage({ tone: "bad", text: t("settings.data.export.error") });
  }

  async function removeAccount() {
    if (!supabase) return;
    setBusy(true);
    try {
      await deleteAccount(supabase);
      setMessage({ tone: "ok", text: t("auth.account.delete.done") });
    } catch {
      setMessage({ tone: "bad", text: t("auth.account.delete.error") });
    } finally {
      setBusy(false);
    }
  }

  function confirmDelete() {
    setMessage(null);
    Alert.alert(t("auth.account.delete.title"), t("auth.account.delete.lead"), [
      { text: t("auth.account.delete.cancel"), style: "cancel" },
      { text: t("auth.account.delete.confirmAction"), style: "destructive", onPress: () => void removeAccount() },
    ]);
  }

  return (
    <Card>
      <AppText variant="title">{t("auth.account.title")}</AppText>
      {account.status === "disabled" ? <AppText tone="muted">{t("auth.soon.lead")}</AppText> : null}
      {account.status === "signedOut" ? (
        <>
          <AppText tone="muted">{t("auth.account.localLead")}</AppText>
          <Button variant="secondary" label={t("auth.account.login")} onPress={() => router.push("/logowanie")} />
        </>
      ) : null}
      {account.status === "signedIn" ? (
        <>
          <AppText variant="label">{t("auth.account.signedInAs", { email: account.email ?? "" })}</AppText>
          <AppText tone="muted">{t("auth.account.signedInLead")}</AppText>
          {pending ? (
            <View style={{ gap: space.sm }}>
              <AppText variant="label">{t("auth.account.migrate.title")}</AppText>
              <AppText tone="muted">{t("auth.account.migrate.lead", { records: tp("settings.data.records", pending.total) })}</AppText>
              {heldCount(pending.heldForConsent) > 0 ? (
                <AppText variant="caption" tone="muted">
                  {tp("auth.account.migrate.held", heldCount(pending.heldForConsent))}
                </AppText>
              ) : null}
              {progress ? <AppText variant="number">{progress}</AppText> : null}
              <Button label={t("auth.account.migrate.action")} onPress={migrate} disabled={busy} />
              <Button variant="secondary" label={t("auth.account.migrate.dismiss")} onPress={dismiss} disabled={busy} />
            </View>
          ) : null}
          <FormMessage message={message} />
          <Button variant="secondary" label={t("auth.account.export.action")} onPress={exportAccount} disabled={busy} />
          <Button variant="secondary" label={t("auth.account.signOut")} onPress={() => void supabase?.auth.signOut()} disabled={busy} />
          <AppText tone="muted">{t("auth.account.delete.lead")}</AppText>
          <Button variant="danger" label={t("auth.account.delete.action")} onPress={confirmDelete} disabled={busy} />
        </>
      ) : null}
    </Card>
  );
}
