import type { ReactNode } from "react";
import { View } from "react-native";
import { radius, space } from "@wydolni/ui-tokens";
import { useAppTheme } from "@/theme";

/** Ostrzeżenie w ramce z lewym paskiem (warn). Treść podaje wywołujący. */
export function Notice({ children }: { children: ReactNode }) {
  const { c } = useAppTheme();
  return (
    <View style={{ backgroundColor: c.warnSoft, borderLeftWidth: 4, borderLeftColor: c.warn, borderRadius: radius.control, padding: space.md, gap: space.xs }}>
      {children}
    </View>
  );
}
