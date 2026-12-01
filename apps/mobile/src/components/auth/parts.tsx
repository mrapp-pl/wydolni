import type { ReactNode } from "react";
import { Pressable, Switch, View } from "react-native";
import { router } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { resolveSiteUrl } from "@wydolni/core/site";
import { borderWidth, layout, radius, space } from "@wydolni/ui-tokens";
import { t } from "@wydolni/ui-tokens/i18n";
import { AppText } from "@/components/ui/AppText";
import { ErrorText } from "@/components/ui/ErrorText";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { useAppTheme } from "@/theme";

/** Adres strony z dokumentami (regulamin, polityka) — otwierane w przeglądarce systemowej. */
const SITE_URL = resolveSiteUrl(process.env.EXPO_PUBLIC_SITE_URL);

export const openDocument = (path: "/regulamin" | "/prywatnosc" | "/zasady-spolecznosci" | "/zastrzezenia") =>
  WebBrowser.openBrowserAsync(`${SITE_URL}${path}`);

/** Stan „Konta wkrótce” — aplikacja działa w trybie lokalnym. */
export function AccountsSoon() {
  return (
    <Card>
      <AppText variant="title">{t("auth.soon.title")}</AppText>
      <AppText>{t("auth.soon.lead")}</AppText>
      <Button label={t("auth.soon.action")} onPress={() => router.navigate("/")} />
    </Card>
  );
}

export type Message = { tone: "ok" | "bad"; text: string } | null;

/** Komunikat formularza (powodzenie albo problem) z obrysem po lewej — kolor nie jest jedynym sygnałem. */
export function FormMessage({ message }: { message: Message }) {
  const { c } = useAppTheme();
  if (!message) return null;
  return (
    <View
      accessibilityLiveRegion="polite"
      style={{
        backgroundColor: message.tone === "ok" ? c.okSoft : c.warnSoft,
        borderLeftWidth: 4,
        borderLeftColor: message.tone === "ok" ? c.ok : c.warn,
        borderRadius: radius.control,
        padding: space.md,
      }}
    >
      <AppText>{message.text}</AppText>
    </View>
  );
}

/** Przełącznik z etykietą (zgody, oświadczenie 16+). */
export function SwitchRow({ label, value, onChange, error }: { label: string; value: boolean; onChange: (v: boolean) => void; error?: string }) {
  const { c } = useAppTheme();
  return (
    <View style={{ gap: space.xs }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm, minHeight: layout.touch }}>
        <Switch value={value} onValueChange={onChange} trackColor={{ true: c.accent, false: c.line }} accessibilityLabel={label} />
        <AppText style={{ flexShrink: 1 }}>{label}</AppText>
      </View>
      {error ? (
        <ErrorText>{error}</ErrorText>
      ) : null}
    </View>
  );
}

/** Jedna opcja z listy wyboru: zaznaczenie = obrys tuszem i kropka (nie tylko kolor). */
export function Choice({ label, hint, selected, onPress }: { label: string; hint?: string; selected: boolean; onPress: () => void }) {
  const { c } = useAppTheme();
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={{
        minHeight: layout.touch,
        flexDirection: "row",
        alignItems: "center",
        gap: space.md,
        padding: space.md,
        borderRadius: radius.control,
        borderWidth: borderWidth.hairline,
        borderColor: selected ? c.ink : c.line,
        backgroundColor: selected ? c.lane : c.surface,
      }}
    >
      <View
        style={{
          width: 20,
          height: 20,
          borderRadius: 10,
          borderWidth: 2,
          borderColor: selected ? c.accent : c.muted,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {selected ? <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: c.accent }} /> : null}
      </View>
      <View style={{ flex: 1 }}>
        <AppText variant="label">{label}</AppText>
        {hint ? (
          <AppText variant="caption" tone="muted">
            {hint}
          </AppText>
        ) : null}
      </View>
    </Pressable>
  );
}

/** Link tekstowy w formularzach konta. */
export function TextButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="link" onPress={onPress} style={{ minHeight: layout.touch, justifyContent: "center" }}>
      <AppText variant="label" style={{ textDecorationLine: "underline" }}>
        {label}
      </AppText>
    </Pressable>
  );
}

export function Section({ title, lead, children }: { title: string; lead?: string; children: ReactNode }) {
  return (
    <View style={{ gap: space.sm }}>
      <AppText variant="title">{title}</AppText>
      {lead ? <AppText tone="muted">{lead}</AppText> : null}
      {children}
    </View>
  );
}
