import { Fragment, useState, type ReactNode } from "react";
import { Switch } from "react-native";
import { t } from "@wydolni/ui-tokens/i18n";
import { Notice, Row } from "@/components/plan/ui";
import { AppText } from "@/components/ui/AppText";
import { LoadingState } from "@/components/ui/LoadingState";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Screen } from "@/components/ui/Screen";
import { TextLink } from "@/components/ui/TextLink";
import { openLegalDocument } from "@/lib/legal";
import { useAppTheme } from "@/theme";
import { consentText, useConsents } from "./useConsents";

export type GatedPurpose = "health_data" | "nutrition_data";

/**
 * Moduł z Danymi o zdrowiu (art. 9 RODO) widoczny dopiero po osobnej zgodzie — jak na web. Bez zgody: krótka
 * informacja, przełącznik zgody (domyślnie wyłączony) i „Włącz moduł”; po zgodzie od razu treść modułu.
 * Po wycofaniu zgody (Więcej → Dokumenty i zgody) moduł znów jest zamknięty, więc nie zapisuje nowych danych.
 *
 *   <ConsentGate purpose="nutrition_data" screen><NutritionDay /></ConsentGate>
 *
 * `screen` — bramka zamiast całego ekranu (dzieci mają własny `Screen`), więc informacja dostaje ramkę ekranu.
 * `fallback` — co pokazać bez zgody zamiast informacji z polem zgody (np. `null` albo krótkie zaproszenie).
 */
export function ConsentGate({
  purpose,
  screen,
  fallback,
  children,
}: {
  purpose: GatedPurpose;
  screen?: boolean;
  fallback?: ReactNode;
  children: ReactNode;
}) {
  const { c } = useAppTheme();
  const { states, onAccount, grant } = useConsents();
  const [checked, setChecked] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (states?.[purpose].granted) return <>{children}</>;
  if (fallback !== undefined) return <>{states ? fallback : null}</>;
  const Frame = screen ? Screen : Fragment;
  if (!states) {
    return (
      <Frame>
        <LoadingState />
      </Frame>
    );
  }

  async function enable() {
    if (!checked) {
      setError(t("legal.gate.checkRequired"));
      return;
    }
    setBusy(true);
    try {
      await grant(purpose);
    } catch {
      setError(t("legal.settings.consents.error"));
      setBusy(false);
    }
  }

  return (
    <Frame>
      <Card>
        <AppText variant="title" accessibilityRole="header">
          {t(`legal.gate.${purpose}.title`)}
        </AppText>
        {states[purpose].at ? (
          <Notice>
            <AppText>{t("legal.gate.withdrawn")}</AppText>
          </Notice>
        ) : null}
        <AppText>{t("legal.gate.lead")}</AppText>
        <AppText tone="muted">
          {t(`legal.consents.${purpose}.covers`)} {t(onAccount ? "legal.gate.account" : "legal.gate.local")}
        </AppText>
        <Row wrap={false}>
          <Switch
            value={checked}
            onValueChange={(value) => {
              setChecked(value);
              setError(null);
            }}
            trackColor={{ true: c.accent, false: c.line }}
            accessibilityLabel={consentText(purpose)}
          />
          <AppText style={{ flexShrink: 1 }}>{consentText(purpose)}</AppText>
        </Row>
        {error ? (
          <AppText variant="caption" tone="bad" accessibilityLiveRegion="polite">
            {error}
          </AppText>
        ) : null}
        <Button label={t("legal.gate.enable")} onPress={() => void enable()} disabled={busy} />
        <TextLink label={t("legal.gate.policy")} underline onPress={() => void openLegalDocument("privacy_policy")} />
      </Card>
    </Frame>
  );
}
