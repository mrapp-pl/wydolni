import { useEffect, useState } from "react";
import { AccessibilityInfo, ActivityIndicator, View } from "react-native";
import { space } from "@wydolni/ui-tokens";
import { t } from "@wydolni/ui-tokens/i18n";
import { useAppTheme } from "@/theme";
import { AppText } from "./AppText";

type Props = {
  /** Domyślnie „Wczytuję…” (common.loading). */
  label?: string;
};

/** Stan ładowania: wskaźnik + tekst; czytnik ekranu ogłasza go (rola progressbar, region live). Przy „ogranicz ruch” sam tekst. */
export function LoadingState({ label = t("common.loading") }: Props) {
  const { c } = useAppTheme();
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    let alive = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((on) => {
      if (alive) setReduceMotion(on);
    });
    const sub = AccessibilityInfo.addEventListener("reduceMotionChanged", setReduceMotion);
    return () => {
      alive = false;
      sub.remove();
    };
  }, []);

  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityLiveRegion="polite"
      style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}
    >
      {reduceMotion ? null : <ActivityIndicator color={c.muted} />}
      <AppText tone="muted">{label}</AppText>
    </View>
  );
}
