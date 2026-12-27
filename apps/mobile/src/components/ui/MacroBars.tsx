import { View } from "react-native";
import { radius, space, type Domain } from "@wydolni/ui-tokens";
import { progressOf } from "@wydolni/core/progress";
import { useAppTheme } from "@/theme";
import { AppText } from "./AppText";

export interface MacroBar {
  key: string;
  label: string;
  value: number;
  /** Cel dzienny; bez niego wiersz pokazuje samą wartość. */
  target?: number;
  /** Cel jako tekst, gdy to zakres (np. węglowodany „250–300”); pasek liczy się nadal do `target`. */
  targetText?: string;
  unit: string;
  /** Mała linia pod paskiem (np. „4,1 g/kg”); bez niej nic. */
  caption?: string;
}

/**
 * Wiersze „nazwa — wartość / cel — pasek” (makroskładniki). Odpowiednik `MacroBars` z weba: liczba zawsze obok celu,
 * pasek jest znakiem, nie komunikatem; przekroczenie ma słowo (`overLabel`), nie tylko kolor.
 */
export function MacroBars({ bars, domain = "food", overLabel }: { bars: readonly MacroBar[]; domain?: Domain; overLabel: string }) {
  const { c } = useAppTheme();
  const fill = c[domain];
  return (
    <View style={{ gap: space.md }}>
      {bars.map((bar) => {
        const p = progressOf(bar.value, bar.target ?? 0);
        const goal = bar.targetText ?? (bar.target ? String(Math.round(bar.target)) : null);
        const text = `${Math.round(bar.value)}${goal ? ` / ${goal}` : ""} ${bar.unit}`;
        return (
          <View
            key={bar.key}
            accessible
            accessibilityRole={bar.target ? "progressbar" : undefined}
            accessibilityLabel={`${bar.label}: ${text}${p.state === "over" ? `, ${overLabel}` : ""}${bar.caption ? `, ${bar.caption}` : ""}`}
            accessibilityValue={
              bar.target
                ? { min: 0, max: 100, now: Math.round(p.fraction * 100), text: `${text}${p.state === "over" ? `, ${overLabel}` : ""}` }
                : undefined
            }
            style={{ gap: space.xs }}
          >
            <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", gap: space.xs }}>
              <AppText variant="label" style={{ flexShrink: 1 }}>{bar.label}</AppText>
              <AppText variant="caption" tone="muted" style={{ flexShrink: 1 }}>
                {text}
                {p.state === "over" ? ` · ${overLabel}` : ""}
              </AppText>
            </View>
            {bar.target ? (
              <View style={{ height: 8, borderRadius: radius.pill, overflow: "hidden", backgroundColor: c.lane }}>
                <View style={{ width: `${Math.round(p.fraction * 100)}%`, height: 8, borderRadius: radius.pill, backgroundColor: fill }} />
              </View>
            ) : null}
            {bar.caption ? (
              <AppText variant="caption" tone="muted">
                {bar.caption}
              </AppText>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}
