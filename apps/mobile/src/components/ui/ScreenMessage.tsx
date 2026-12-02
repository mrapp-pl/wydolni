import { type ReactNode } from "react";
import { AppText } from "./AppText";
import { Screen } from "./Screen";

/** Pełnoekranowy komunikat (błąd renderowania, nieznany adres): tytuł, jedno zdanie i akcje. */
export function ScreenMessage({ title, lead, children }: { title: string; lead: string; children: ReactNode }) {
  return (
    <Screen>
      <AppText variant="title" accessibilityRole="header">
        {title}
      </AppText>
      <AppText tone="muted">{lead}</AppText>
      {children}
    </Screen>
  );
}
