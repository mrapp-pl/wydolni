import { ActivityIndicator, View } from "react-native";
import { space } from "@wydolni/ui-tokens";
import { t } from "@wydolni/ui-tokens/i18n";
import { useAppTheme } from "@/theme";
import { AppText } from "./AppText";
import { SkeletonCard } from "./Skeleton";
import { useReduceMotion } from "./useReduceMotion";

type Props = {
  /** Domyślnie „Wczytuję…” (common.loading). */
  label?: string;
  /** `cards`: zamiast samego wskaźnika układ zastępczy ekranu (dwie karty) — dla ekranów kart. */
  shape?: "inline" | "cards";
};

/** Stan ładowania: wskaźnik + tekst; czytnik ekranu ogłasza go (rola progressbar, region live). Przy „ogranicz ruch” sam tekst. */
export function LoadingState({ label = t("common.loading"), shape = "inline" }: Props) {
  const { c } = useAppTheme();
  const reduceMotion = useReduceMotion();

  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityLiveRegion="polite"
      style={shape === "cards" ? { gap: space.lg } : { flexDirection: "row", alignItems: "center", gap: space.sm }}
    >
      {shape === "cards" ? (
        <>
          <AppText tone="muted">{label}</AppText>
          <SkeletonCard rows={2} />
          <SkeletonCard rows={4} />
        </>
      ) : (
        <>
          {reduceMotion ? null : <ActivityIndicator color={c.muted} />}
          <AppText tone="muted">{label}</AppText>
        </>
      )}
    </View>
  );
}
