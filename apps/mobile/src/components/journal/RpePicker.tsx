import { Pressable, View } from "react-native";
import { rpeAfterPick } from "@wydolni/core/training-load";
import { borderWidth, layout, radius, space } from "@wydolni/ui-tokens";
import { t } from "@wydolni/ui-tokens/i18n";
import { AppText } from "@/components/ui/AppText";
import { useAppTheme } from "@/theme";

const VALUES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as const;

/** Effort rating 1–10 in one tap (same wording as the web picker); tapping the selected value clears it. */
export function RpePicker({ value, onChange }: { value: number | null; onChange: (value: number | null) => void }) {
  const { c } = useAppTheme();
  return (
    <View style={{ gap: space.xs }} accessibilityRole="radiogroup" accessibilityLabel={t("journal.rpe.title")}>
      <AppText variant="label">{t("journal.rpe.title")}</AppText>
      <AppText variant="caption" tone="muted">
        {t("journal.rpe.lead")}
      </AppText>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
        {VALUES.map((v) => {
          const selected = value === v;
          return (
            <Pressable
              key={v}
              accessibilityRole="radio"
              accessibilityLabel={t("journal.rpe.pick", { value: v })}
              accessibilityState={{ checked: selected }}
              accessibilityHint={selected ? t("journal.rpe.clear") : undefined}
              onPress={() => onChange(rpeAfterPick(value, v))}
              style={{
                minHeight: layout.touch,
                minWidth: layout.touch,
                alignItems: "center",
                justifyContent: "center",
                borderRadius: radius.control,
                borderWidth: borderWidth.hairline,
                borderColor: selected ? c.ink : c.lineStrong,
                backgroundColor: selected ? c.ink : c.surface,
              }}
            >
              <AppText variant="label" style={selected ? { color: c.bg } : undefined}>
                {v}
              </AppText>
            </Pressable>
          );
        })}
      </View>
      <AppText variant="caption" tone="muted">
        {t("journal.rpe.scale")}
      </AppText>
    </View>
  );
}
