import type { ReactNode } from "react";
import { View } from "react-native";
import { radius, space, type Domain } from "@wydolni/ui-tokens";
import { progressOf } from "@wydolni/core/progress";
import { useAppTheme } from "@/theme";
import { AppText } from "./AppText";
import { Icon } from "./Icon";

/**
 * „Jak mi dziś idzie”: wartość wobec celu — telefonowy odpowiednik `ProgressRing` z weba, bez `react-native-svg`
 * (nowa zależność = decyzja właściciela). Duża liczba (`children`) nad grubym paskiem w kolorze obszaru; tor to ten sam
 * kolor w 22%. Po przekroczeniu celu pasek zostaje pełny, a pod nim pojawia się cieńsza „druga runda” z nadwyżką.
 * Stan („na celu”, „ponad cel”) to ikona + słowo (`stateLabel`), nigdy sam kolor; `label` to pełny opis dla czytnika.
 */
export function ProgressMeter({
  domain,
  value,
  target,
  label,
  stateLabel,
  children,
}: {
  domain: Domain;
  value: number;
  target: number;
  label: string;
  stateLabel?: Partial<Record<"met" | "over", string>>;
  children?: ReactNode;
}) {
  const { c } = useAppTheme();
  const p = progressOf(value, target);
  const word = p.state === "met" || p.state === "over" ? stateLabel?.[p.state] : undefined;
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={word ? `${label}, ${word}` : label}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(p.fraction * 100), text: word ? `${label}, ${word}` : label }}
      style={{ gap: space.sm }}
    >
      {children ? (
        <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
          {children}
        </View>
      ) : null}
      <View style={{ height: 14, borderRadius: radius.pill, overflow: "hidden", backgroundColor: c.lane }}>
        <View style={{ width: `${Math.round(p.fraction * 100)}%`, height: 14, borderRadius: radius.pill, backgroundColor: c[domain] }} />
      </View>
      {p.over > 0 ? (
        <View style={{ height: 6, borderRadius: radius.pill, overflow: "hidden", backgroundColor: c.lane }}>
          <View style={{ width: `${Math.round(Math.min(1, p.over) * 100)}%`, height: 6, borderRadius: radius.pill, backgroundColor: c.ink }} />
        </View>
      ) : null}
      {word ? (
        <View style={{ flexDirection: "row", alignItems: "center", gap: space.xs, paddingRight: space.xs }}>
          <Icon name={p.state === "met" ? "check" : "info"} size={14} color={c.muted} />
          <AppText variant="caption" tone="muted" style={{ flexShrink: 1 }}>
            {word}
          </AppText>
        </View>
      ) : null}
    </View>
  );
}
