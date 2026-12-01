import { View } from "react-native";
import { radius, space } from "@wydolni/ui-tokens";
import { t } from "@wydolni/ui-tokens/i18n";
import { AppText } from "@/components/ui/AppText";
import { Icon } from "@/components/ui/Icon";
import { TextLink } from "@/components/ui/TextLink";
import { openLegalDocument } from "@/lib/legal";
import { useAppTheme } from "@/theme";

/** Rodzaje krótkich zastrzeżeń — brzmienie z Zastrzeżeń zdrowotnych § 11 (`legal.health.*`), jak na web. */
export type HealthDisclaimerKind = "general" | "stop" | "recovery" | "nutrition" | "forecast" | "advanced_unit" | "minor_reduction";

/**
 * Krótkie zastrzeżenie zdrowotne z linkiem do pełnych Zastrzeżeń (otwiera stronę w przeglądarce). Neutralne:
 * ikona „i”, tło `zebra`. Kalkulatory i plan → general, dzień startu → stop, regeneracja → recovery, żywienie → nutrition.
 */
export function HealthDisclaimer({ kind = "general" }: { kind?: HealthDisclaimerKind }) {
  const { c } = useAppTheme();
  return (
    <View
      accessibilityLabel={t("legal.health.more")}
      style={{
        flexDirection: "row",
        gap: space.sm,
        backgroundColor: c.zebra,
        borderLeftWidth: 4,
        borderLeftColor: c.muted,
        borderRadius: radius.control,
        padding: space.md,
      }}
    >
      <Icon name="info" size={18} color={c.muted} />
      <View style={{ flex: 1, gap: space.xs }}>
        <AppText variant="caption">{t(`legal.health.${kind}`)}</AppText>
        <TextLink label={t("legal.health.more")} variant="caption" underline onPress={() => void openLegalDocument("health_disclaimer")} />
      </View>
    </View>
  );
}
