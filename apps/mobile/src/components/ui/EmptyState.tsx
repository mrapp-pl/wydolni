import type { ReactNode } from "react";
import { View } from "react-native";
import { radius, space } from "@wydolni/ui-tokens";
import { useAppTheme } from "@/theme";
import { AppText } from "./AppText";
import { Icon, type IconName } from "./Icon";
import { TrackLanes } from "./TrackLanes";

type EmptyStateProps = {
  icon: IconName;
  /** Jedno zdanie: co tu będzie albo co zrobić. Bez przykładowych (fałszywych) danych. */
  text: string;
  /** Opcjonalna akcja — tylko taka, która naprawdę działa. */
  action?: ReactNode;
  /**
   * `page` — pierwszy kontakt z ekranem: tory bieżni w tle, ikona w kółku, nagłówek, jedno zdanie, jedna akcja
   * (tak samo jak `EmptyState variant="page"` na webie). Wymaga `title`.
   */
  variant?: "compact" | "page";
  title?: string;
};

export function EmptyState({ icon, text, action, variant = "compact", title }: EmptyStateProps) {
  const { c } = useAppTheme();
  if (variant === "page" && title) {
    return (
      <View style={{ alignItems: "center", gap: space.md, paddingVertical: space.xxl, paddingHorizontal: space.lg, overflow: "hidden" }}>
        <TrackLanes />
        <View style={{ width: 48, height: 48, borderRadius: radius.pill, alignItems: "center", justifyContent: "center", backgroundColor: c.accentSoft }}>
          <Icon name={icon} size={24} color={c.accent} />
        </View>
        <AppText variant="title" accessibilityRole="header" style={{ textAlign: "center" }}>
          {title}
        </AppText>
        <AppText tone="muted" style={{ textAlign: "center" }}>
          {text}
        </AppText>
        {action}
      </View>
    );
  }
  return (
    <View style={{ alignItems: "center", gap: space.lg, paddingVertical: space.xxl, paddingHorizontal: space.lg }}>
      <Icon name={icon} size={32} color={c.muted} />
      <AppText tone="muted" style={{ textAlign: "center" }}>
        {text}
      </AppText>
      {action}
    </View>
  );
}
