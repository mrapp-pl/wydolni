import type { ReactNode } from "react";
import { View } from "react-native";
import { radius, space } from "@wydolni/ui-tokens";
import { useAppTheme } from "@/theme";
import { AppText } from "./AppText";

type Tone = "neutral" | "accent" | "ok" | "warn" | "bad";

/** Jedyna plakietka (pigułka) aplikacji: status, priorytet, źródło. Odpowiednik `Badge` z weba; kolor nigdy nie jest jedynym sygnałem — zawsze słowo. */
export function Badge({ tone = "neutral", children }: { tone?: Tone; children: ReactNode }) {
  const { c } = useAppTheme();
  const bg = { neutral: c.lane, accent: c.accentSoft, ok: c.okSoft, warn: c.warnSoft, bad: c.badSoft }[tone];
  const fg = ({ neutral: "ink", accent: "accent", ok: "ok", warn: "warn", bad: "bad" } as const)[tone];
  return (
    <View style={{ backgroundColor: bg, borderRadius: radius.pill, paddingHorizontal: space.sm, paddingVertical: 2, alignSelf: "flex-start" }}>
      <AppText variant="caption" tone={fg}>
        {children}
      </AppText>
    </View>
  );
}

