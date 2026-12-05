import type { ReactNode } from "react";
import { View } from "react-native";
import { space } from "@wydolni/ui-tokens";

/** Rząd elementów z odstępem z tokenów; domyślnie zawija się na wąskim ekranie. */
export function Row({ children, wrap = true }: { children: ReactNode; wrap?: boolean }) {
  return <View style={{ flexDirection: "row", flexWrap: wrap ? "wrap" : "nowrap", alignItems: "center", gap: space.sm }}>{children}</View>;
}
