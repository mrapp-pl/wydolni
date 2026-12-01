import type { ReactNode } from "react";
import { View } from "react-native";
import { space } from "@wydolni/ui-tokens";
import { useAppTheme } from "@/theme";
import { AppText } from "./AppText";
import { Icon, type IconName } from "./Icon";

type EmptyStateProps = {
  icon: IconName;
  /** Jedno zdanie: co tu będzie albo co zrobić. Bez przykładowych (fałszywych) danych. */
  text: string;
  /** Opcjonalna akcja — tylko taka, która naprawdę działa. */
  action?: ReactNode;
};

export function EmptyState({ icon, text, action }: EmptyStateProps) {
  const { c } = useAppTheme();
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
