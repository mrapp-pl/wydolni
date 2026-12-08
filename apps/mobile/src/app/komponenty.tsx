import { Redirect } from "expo-router";
import { View } from "react-native";
import { space } from "@wydolni/ui-tokens";
import { t } from "@wydolni/ui-tokens/i18n";
import { AppText } from "@/components/ui/AppText";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Field } from "@/components/ui/Field";
import { PaceRhythm } from "@/components/ui/PaceRhythm";
import { RouteLine } from "@/components/ui/RouteLine";
import { Screen } from "@/components/ui/Screen";

// Podgląd komponentów do przeglądów wyglądu (design-refinement). Odpowiednik /app/komponenty na web.
// Trasa jest zarejestrowana zawsze, więc w buildzie produkcyjnym (`!__DEV__`) przekierowujemy na start.
export default function ComponentsPreviewRoute() {
  if (!__DEV__) return <Redirect href="/" />;
  return <ComponentsPreview />;
}

function ComponentsPreview() {
  return (
    <Screen>
      <AppText tone="muted">{t("preview.lead")}</AppText>

      <Card>
        <AppText variant="title">{t("preview.buttons")}</AppText>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.md }}>
          <Button label={t("preview.primary")} />
          <Button label={t("preview.secondary")} variant="secondary" />
          <Button label={t("preview.ghost")} variant="ghost" />
          <Button label={t("preview.disabled")} disabled />
        </View>
      </Card>

      <Card>
        <AppText variant="title">{t("preview.fields")}</AppText>
        <Field label={t("preview.fieldLabel")} hint={t("preview.fieldHint")} keyboardType="decimal-pad" numeric />
        <Field label={t("preview.fieldErrorLabel")} error={t("preview.fieldError")} numeric />
      </Card>

      <Card>
        <AppText variant="title">{t("preview.card")}</AppText>
        <AppText tone="muted">{t("preview.cardText")}</AppText>
      </Card>

      <Card>
        <AppText variant="title">{t("preview.empty")}</AppText>
        <EmptyState icon="journal" text={t("panel.journal.empty")} />
      </Card>

      <Card>
        <EmptyState variant="page" icon="journal" title={t("journal.emptyTitle")} text={t("journal.empty")} />
      </Card>

      <Card>
        <AppText variant="title">{t("preview.motif")}</AppText>
        <RouteLine seed={0} />
        <RouteLine seed={1} />
        <PaceRhythm paces={[300, 305, 298, 310, 322, 301, 296]} />
      </Card>
    </Screen>
  );
}
