import type { ReactNode } from "react";
import { View } from "react-native";
import { radius, space } from "@wydolni/ui-tokens";
import { useAppTheme } from "@/theme";
import { AppText } from "./AppText";

/**
 * Rama pierwszego uruchomienia: jedno pytanie naraz (kierunek aplikacji §5.6). Odpowiednik `StepFlow` z weba.
 *   - postęp to tekst „2 / 4” plus rząd znaczników (nigdy sam kolor); `progressLabel` to pełny opis dla czytnika ekranu,
 *   - pytanie jest jedynym nagłówkiem, podpowiedź pod nim,
 *   - przyciski wchodzą jako slot `actions` (jeden główny przycisk na ekran).
 */
export function StepFlow({
  step,
  total,
  progressLabel,
  title,
  hint,
  children,
  actions,
}: {
  /** Bieżący krok, od 1. */
  step: number;
  total: number;
  progressLabel: string;
  title: string;
  hint?: string;
  children?: ReactNode;
  actions?: ReactNode;
}) {
  const { c } = useAppTheme();
  const current = Math.min(total, Math.max(1, step));
  return (
    <View style={{ gap: space.lg, padding: space.lg, borderRadius: radius.card, borderWidth: 1, borderColor: c.line, backgroundColor: c.surface }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
        <View accessible accessibilityLabel={progressLabel}>
          <AppText variant="caption" tone="muted">
            {current} / {total}
          </AppText>
        </View>
        <View style={{ flex: 1, flexDirection: "row", gap: space.xs }} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
          {Array.from({ length: total }, (_, i) => (
            <View key={i} style={{ flex: 1, height: 6, borderRadius: radius.pill, backgroundColor: i + 1 <= current ? c.accent : c.lane }} />
          ))}
        </View>
      </View>
      <View style={{ gap: space.xs }}>
        <AppText variant="heading">{title}</AppText>
        {hint ? (
          <AppText variant="caption" tone="muted">
            {hint}
          </AppText>
        ) : null}
      </View>
      {children}
      {actions ? <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: space.sm }}>{actions}</View> : null}
    </View>
  );
}
