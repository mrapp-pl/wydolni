import { View } from "react-native";
import { formatKm } from "@wydolni/core/plan-week";
import { radius, space } from "@wydolni/ui-tokens";
import { AppText } from "@/components/ui/AppText";
import { useAppTheme } from "@/theme";

const BAR_AREA = 96;

/**
 * Kilometry miesiąc po miesiącu jako 12 słupków (odpowiednik web `MonthBars`). Skala do największego miesiąca,
 * najlepszy miesiąc w kolorze akcentu z liczbą km nad słupkiem; reszta w `muted`, pusty miesiąc to cienka kreska `line`.
 * Każda kolumna ma własną etykietę dla czytnika („styczeń: 12,3 km”), więc liczby nie zależą od koloru ani wysokości.
 */
export function MonthBars({ monthlyKm, monthName }: { monthlyKm: readonly number[]; monthName: (month: number) => string }) {
  const { c } = useAppTheme();
  const max = Math.max(...monthlyKm, 0);
  if (max <= 0) return null;
  const best = monthlyKm.reduce((b, km, i) => (km > monthlyKm[b]! ? i : b), 0);
  return (
    <View style={{ flexDirection: "row", gap: space.xs }}>
      {monthlyKm.map((km, i) => {
        const isBest = i === best;
        return (
          <View key={i} accessible accessibilityLabel={`${monthName(i + 1)}: ${formatKm(km)} km`} style={{ flex: 1, alignItems: "center", gap: space.xs }}>
            <View style={{ height: BAR_AREA, width: "100%", justifyContent: "flex-end", alignItems: "center" }}>
              {isBest ? (
                <AppText variant="caption" numberOfLines={1} style={{ marginBottom: 2 }}>
                  {formatKm(km, 0)}
                </AppText>
              ) : null}
              <View
                style={{
                  width: "100%",
                  height: km > 0 ? Math.max(3, (km / max) * (BAR_AREA - 20)) : 2,
                  borderRadius: radius.control / 2,
                  backgroundColor: km <= 0 ? c.line : isBest ? c.accent : c.muted,
                }}
              />
            </View>
            <AppText variant="caption" tone="muted" importantForAccessibility="no" accessibilityElementsHidden>
              {monthName(i + 1).slice(0, 1).toUpperCase()}
            </AppText>
          </View>
        );
      })}
    </View>
  );
}
