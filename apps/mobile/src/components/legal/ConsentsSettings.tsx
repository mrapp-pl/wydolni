import { useState } from "react";
import { Alert, View } from "react-native";
import { CONSENTS, consentListed, type ConsentPurpose } from "@wydolni/core/legal-documents";
import { CONSENT_DATA_MODULES, type ConsentState } from "@wydolni/data/consents";
import { borderWidth, space } from "@wydolni/ui-tokens";
import { t } from "@wydolni/ui-tokens/i18n";
import { consentModeText, consentWithdrawEffect, consentWithdrawMessage } from "@wydolni/ui-tokens/i18n/consents";
import { Row } from "@/components/plan/ui";
import { AppText } from "@/components/ui/AppText";
import { LoadingState } from "@/components/ui/LoadingState";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Icon } from "@/components/ui/Icon";
import { formatLegalDate } from "@/lib/legal";
import { useAppTheme } from "@/theme";
import { consentText, useConsents } from "./useConsents";

type Message = { purpose: ConsentPurpose; tone: "ok" | "bad"; text: string } | null;

function Status({ state }: { state: ConsentState }) {
  const { c } = useAppTheme();
  if (state.granted && state.at) {
    return (
      <Row wrap={false}>
        <Icon name="check" size={18} color={c.ok} />
        <AppText style={{ flexShrink: 1 }}>{t("legal.settings.consents.granted", { date: formatLegalDate(state.at) })}</AppText>
      </Row>
    );
  }
  return (
    <AppText tone="muted">
      {state.at ? t("legal.settings.consents.withdrawn", { date: formatLegalDate(state.at) }) : t("legal.settings.consents.never")}
    </AppText>
  );
}

/** Zgody na telefonie: stan, wyrażenie (z pełną treścią), wycofanie ze skutkiem i usunięcie danych modułu. */
export function ConsentsSettings() {
  const { c } = useAppTheme();
  const { states, onAccount, grant, withdraw, deleteData } = useConsents();
  const [message, setMessage] = useState<Message>(null);
  const [busy, setBusy] = useState(false);

  async function run(purpose: ConsentPurpose, action: () => Promise<string | { ok: boolean; text: string }>) {
    setBusy(true);
    try {
      const result = await action();
      setMessage(
        typeof result === "string" ? { purpose, tone: "ok", text: result } : { purpose, tone: result.ok ? "ok" : "bad", text: result.text },
      );
    } catch {
      setMessage({ purpose, tone: "bad", text: t("legal.settings.consents.error") });
    } finally {
      setBusy(false);
    }
  }

  function confirmWithdraw(purpose: ConsentPurpose) {
    const hasData = CONSENT_DATA_MODULES[purpose].length > 0;
    const deletes = onAccount && hasData;
    const body = [consentWithdrawEffect(purpose, onAccount), hasData ? consentModeText("exportHint", onAccount) : ""].filter(Boolean).join("\n\n");
    Alert.alert(t(`legal.consents.${purpose}.name`), body, [
      { text: t("legal.settings.consents.cancel"), style: "cancel" },
      {
        text: consentModeText("confirmWithdraw", deletes),
        style: deletes ? "destructive" : "default",
        onPress: () => void run(purpose, async () => consentWithdrawMessage(await withdraw(purpose))),
      },
    ]);
  }

  function confirmDelete(purpose: ConsentPurpose) {
    Alert.alert(t(`legal.consents.${purpose}.deleteAction`), consentModeText("deleteConfirm", onAccount), [
      { text: t("legal.settings.consents.cancel"), style: "cancel" },
      {
        text: t("settings.data.delete.confirmAction"),
        style: "destructive",
        onPress: () =>
          void run(purpose, async () => consentModeText((await deleteData(purpose)) > 0 ? "deleted" : "nothingToDelete", onAccount)),
      },
    ]);
  }

  return (
    <Card>
      <AppText variant="title" accessibilityRole="header">
        {t("legal.settings.consents.title")}
      </AppText>
      <AppText tone="muted">{t("legal.settings.consents.lead")}</AppText>
      {!states ? (
        <LoadingState />
      ) : (
        CONSENTS.filter(({ purpose }) => consentListed(purpose, states[purpose].granted)).map(({ purpose }, index) => {
          const state = states[purpose];
          const hasData = CONSENT_DATA_MODULES[purpose].length > 0;
          return (
            <View
              key={purpose}
              style={{
                gap: space.sm,
                paddingTop: index === 0 ? 0 : space.md,
                borderTopWidth: index === 0 ? 0 : borderWidth.hairline,
                borderTopColor: c.line,
              }}
            >
              <AppText variant="label">{t(`legal.consents.${purpose}.name`)}</AppText>
              <AppText variant="caption" tone="muted">
                {t(`legal.consents.${purpose}.covers`)}
              </AppText>
              <Status state={state} />
              {message?.purpose === purpose ? (
                <AppText tone={message.tone} accessibilityLiveRegion="polite">
                  {message.text}
                </AppText>
              ) : null}
              {state.granted ? (
                <Button variant="secondary" label={t("legal.settings.consents.withdraw")} onPress={() => confirmWithdraw(purpose)} disabled={busy} />
              ) : purpose === "marketing_email" ? (
                <AppText variant="caption" tone="muted">
                  {t("legal.settings.consents.needsAccount")}
                </AppText>
              ) : (
                <>
                  {/* Pełna treść zgody przed przyciskiem — to ją hashujemy jako dowód (`text_hash`). */}
                  <View style={{ borderLeftWidth: 2, borderLeftColor: c.line, paddingLeft: space.md }}>
                    <AppText variant="caption">{consentText(purpose)}</AppText>
                  </View>
                  <Button
                    variant="secondary"
                    label={t("legal.settings.consents.grant")}
                    disabled={busy}
                    onPress={() =>
                      void run(purpose, async () => {
                        await grant(purpose);
                        return t("legal.settings.consents.grantedDone");
                      })
                    }
                  />
                </>
              )}
              {!state.granted && hasData ? (
                <Button variant="danger" label={t(`legal.consents.${purpose}.deleteAction`)} onPress={() => confirmDelete(purpose)} disabled={busy} />
              ) : null}
            </View>
          );
        })
      )}
      <AppText variant="caption" tone="muted">
        {t("legal.settings.consents.evidence")}
      </AppText>
    </Card>
  );
}
