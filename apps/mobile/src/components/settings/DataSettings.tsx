import { useState } from "react";
import { Alert, View } from "react-native";
import type { CsvExportKind } from "@wydolni/data/csv-export";
import { countAllData, deleteAllData, LOCAL_COLLECTIONS, type DataModule } from "@wydolni/data/account";
import { space } from "@wydolni/ui-tokens";
import { t, tp, type MessageKey } from "@wydolni/ui-tokens/i18n";
import { useLocalData } from "@/components/plan/data";
import { Row } from "@/components/ui/Row";
import { AppText } from "@/components/ui/AppText";
import { LoadingState } from "@/components/ui/LoadingState";
import { LoadErrorState } from "@/components/ui/LoadErrorState";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { useAccount } from "@/lib/account";
import { useModules } from "@/lib/modules";
import { store } from "@/lib/data";
import { removeExportFiles, shareCsv, shareExport } from "./exportFile";

const MODULE_ORDER: DataModule[] = ["journal", "plan", "races", "profile", "nutrition", "shoes", "wellness", "goals", "assistant"];

type Message = { tone: "ok" | "bad"; text: string } | null;

const EMPTY_KEY = {
  training: "settings.data.export.more.csvEmpty",
  body: "settings.data.export.more.bodyEmpty",
  strength: "settings.data.export.more.strengthEmpty",
  races: "settings.data.export.more.racesEmpty",
} as const;

/** „Twoje dane” w trybie lokalnym: podsumowanie, eksport (udostępnienie pliku) i usunięcie z potwierdzeniem. */
export function DataSettings() {
  const { data: counts, failed, reload } = useLocalData(() => countAllData(store));
  // Sekcja zawsze dotyczy danych w telefonie (account.ts); po zalogowaniu to tylko resztki bez konta.
  const signedIn = useAccount().status === "signedIn";
  const [message, setMessage] = useState<Message>(null);
  const [busy, setBusy] = useState(false);
  const strengthOn = useModules().modules.includes("strength");

  const modules = counts
    ? MODULE_ORDER.map((module) => ({
        module,
        count: LOCAL_COLLECTIONS.filter((c) => c.module === module).reduce((sum, c) => sum + counts[c.name], 0),
      })).filter((m) => m.count > 0)
    : [];

  async function exportData() {
    setBusy(true);
    const result = await shareExport();
    setBusy(false);
    if (result.kind === "shared") setMessage({ tone: "ok", text: t("settings.data.export.done", { file: result.file }) });
    else if (result.kind === "unavailable") setMessage({ tone: "bad", text: t("settings.data.export.shareUnavailable") });
    else setMessage({ tone: "bad", text: t("settings.data.export.error") });
  }

  async function exportCsv(kind: CsvExportKind) {
    setBusy(true);
    const result = await shareCsv(kind);
    setBusy(false);
    if (result.kind === "shared") setMessage({ tone: "ok", text: t("settings.data.export.done", { file: result.file }) });
    else if (result.kind === "empty") setMessage({ tone: "bad", text: t(EMPTY_KEY[kind]) });
    else if (result.kind === "unavailable") setMessage({ tone: "bad", text: t("settings.data.export.shareUnavailable") });
    else setMessage({ tone: "bad", text: t("settings.data.export.error") });
  }

  async function removeAll() {
    setBusy(true);
    try {
      await deleteAllData(store);
      removeExportFiles();
      setMessage({ tone: "ok", text: t("settings.data.delete.done") });
    } catch {
      setMessage({ tone: "bad", text: t("settings.data.delete.error") });
    } finally {
      setBusy(false);
      reload();
    }
  }

  function confirmDelete() {
    setMessage(null);
    Alert.alert(t("settings.data.delete.alertTitle"), t("settings.data.delete.alertBody"), [
      { text: t("settings.data.delete.alertExportFirst"), onPress: () => void exportData() },
      { text: t("settings.data.delete.cancel"), style: "cancel" },
      { text: t("settings.data.delete.confirmAction"), style: "destructive", onPress: () => void removeAll() },
    ]);
  }

  return (
    <Card>
      <AppText variant="title">{t(signedIn ? "settings.data.titleAccount" : "settings.data.title")}</AppText>
      <AppText tone="muted">{t(signedIn ? "settings.data.localAccount" : "settings.data.localMobile")}</AppText>

      <AppText variant="label">{t("settings.data.summary")}</AppText>
      {!counts ? (
        failed ? <LoadErrorState onRetry={reload} /> : <LoadingState />
      ) : modules.length === 0 ? (
        <AppText tone="muted">{t("settings.data.summaryEmpty")}</AppText>
      ) : (
        <View style={{ gap: space.xs }}>
          {modules.map((m) => (
            <Row key={m.module} wrap={false}>
              <AppText style={{ flex: 1 }}>{t(`settings.data.modules.${m.module}` as MessageKey)}</AppText>
              <AppText variant="number" tone="muted">
                {tp("settings.data.records", m.count)}
              </AppText>
            </Row>
          ))}
        </View>
      )}

      {message ? (
        <AppText tone={message.tone} accessibilityLiveRegion="polite">
          {message.text}
        </AppText>
      ) : null}

      <AppText variant="label">{t("settings.data.export.title")}</AppText>
      <AppText tone="muted">{t("settings.data.export.lead")}</AppText>
      <Button variant="secondary" label={t("settings.data.export.shareAction")} onPress={exportData} disabled={busy} />
      <AppText variant="label">{t("settings.data.export.more.csvTitle")}</AppText>
      <AppText tone="muted">{t("settings.data.export.more.csvLead")}</AppText>
      {counts && counts.activities === 0 ? <AppText tone="muted">{t("settings.data.export.more.csvEmpty")}</AppText> : null}
      <Button variant="secondary" label={t("journal.exportCsv")} onPress={() => exportCsv("training")} disabled={busy || !counts || counts.activities === 0} />
      <AppText variant="label">{t("settings.data.export.more.bodyTitle")}</AppText>
      <AppText tone="muted">{t("settings.data.export.more.bodyLead")}</AppText>
      {counts && counts.wellness_days === 0 ? <AppText tone="muted">{t("settings.data.export.more.bodyEmpty")}</AppText> : null}
      <Button variant="secondary" label={t("settings.data.export.more.bodyAction")} onPress={() => exportCsv("body")} disabled={busy || !counts || counts.wellness_days === 0} />
      {strengthOn ? (
        <>
          <AppText variant="label">{t("settings.data.export.more.strengthTitle")}</AppText>
          <AppText tone="muted">{t("settings.data.export.more.strengthLead")}</AppText>
          <Button variant="secondary" label={t("settings.data.export.more.strengthAction")} onPress={() => exportCsv("strength")} disabled={busy} />
        </>
      ) : null}
      <AppText variant="label">{t("settings.data.export.more.racesTitle")}</AppText>
      <AppText tone="muted">{t("settings.data.export.more.racesLead")}</AppText>
      {counts && counts.races === 0 ? <AppText tone="muted">{t("settings.data.export.more.racesEmpty")}</AppText> : null}
      <Button variant="secondary" label={t("races.shareCsv")} onPress={() => exportCsv("races")} disabled={busy || !counts || counts.races === 0} />
      <AppText variant="caption" tone="muted">
        {t("settings.data.export.more.phoneHint")}
      </AppText>

      <AppText variant="label">{t("settings.data.delete.title")}</AppText>
      <AppText tone="muted">{t("settings.data.delete.lead")}</AppText>
      <Button variant="secondary" label={t("settings.data.delete.action")} onPress={confirmDelete} disabled={busy} />
    </Card>
  );
}
