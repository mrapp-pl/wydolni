import { useState } from "react";
import { Pressable, View } from "react-native";
import { LEGAL_DOCUMENTS } from "@wydolni/core/legal-documents";
import { borderWidth, layout, space } from "@wydolni/ui-tokens";
import { t, type MessageKey } from "@wydolni/ui-tokens/i18n";
import { Badge } from "@/components/ui/Badge";
import { AppText } from "@/components/ui/AppText";
import { Card } from "@/components/ui/Card";
import { Icon } from "@/components/ui/Icon";
import { legalDraft, openLegalDocument } from "@/lib/legal";
import { useAppTheme } from "@/theme";

/** Lista Dokumentów; każdy otwiera wersję webową w przeglądarce systemowej (jedno źródło treści). */
export function DocumentsList() {
  const { c } = useAppTheme();
  const [error, setError] = useState(false);
  return (
    <Card>
      <AppText variant="title" accessibilityRole="header">
        {t("legal.settings.documents.title")}
      </AppText>
      <AppText tone="muted">{t("legal.screen.lead")}</AppText>
      {error ? (
        <AppText tone="bad" accessibilityLiveRegion="polite">
          {t("legal.screen.openError")}
        </AppText>
      ) : null}
      <View>
        {LEGAL_DOCUMENTS.map((doc, index) => (
          <Pressable
            key={doc.id}
            accessibilityRole="link"
            onPress={async () => setError(!(await openLegalDocument(doc.id)))}
            style={({ pressed }) => ({
              minHeight: layout.touch + space.md,
              flexDirection: "row",
              alignItems: "center",
              gap: space.md,
              paddingVertical: space.sm,
              backgroundColor: pressed ? c.zebra : "transparent",
              borderTopWidth: index === 0 ? 0 : borderWidth.hairline,
              borderTopColor: c.line,
            })}
          >
            <View style={{ flex: 1, gap: space.xs }}>
              <AppText variant="label">{t(`legal.documents.${doc.id}.title` as MessageKey)}</AppText>
              <AppText variant="caption" tone="muted">
                {t(`legal.documents.${doc.id}.lead` as MessageKey)}
              </AppText>
              {legalDraft(doc.id) ? <Badge tone="warn">{t("legal.settings.documents.draft")}</Badge> : null}
            </View>
            <Icon name="chevronRight" size={18} color={c.muted} />
          </Pressable>
        ))}
      </View>
    </Card>
  );
}
