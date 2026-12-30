import { isModuleVisible, type AppModule } from "@wydolni/core/app-modules";
import { Link, type Href } from "expo-router";
import { Pressable, View } from "react-native";
import { borderWidth, layout, radius, space } from "@wydolni/ui-tokens";
import { t, type MessageKey } from "@wydolni/ui-tokens/i18n";
import { AppText } from "@/components/ui/AppText";
import { Icon, type IconName } from "@/components/ui/Icon";
import { Screen } from "@/components/ui/Screen";
import { useStrengthOn } from "@/lib/coaching";
import { GymInviteCard } from "@/components/strength/GymInviteCard";
import { useModules } from "@/lib/modules";
import { useAppTheme } from "@/theme";

type MoreItem = { href: Href; label: MessageKey; icon: IconName; module?: AppModule };

/**
 * Te same grupy i kolejność co „Więcej” w panelu web (navigation.ts: Trening · Zdrowie i cele · Narzędzia i konto).
 * W ostatniej grupie najpierw to, czego używa się co tydzień (kalkulatory, profil, połączenia, ustawienia — jak w menu web), a dopiero
 * potem materiały pomocnicze (katalog, słownik, dokumenty): „Ustawienia” mają być w zasięgu jednego przewinięcia na 320 px (decyzja 85).
 */
const groups: { label: MessageKey; items: MoreItem[] }[] = [
  {
    label: "nav.groupTraining",
    items: [
      { href: "/plan", label: "nav.plan", icon: "plan", module: "running" },
      { href: "/silownia", label: "nav.strength", icon: "strength", module: "strength" },
      { href: "/starty", label: "nav.races", icon: "races", module: "running" },
      { href: "/wiecej/buty", label: "nav.shoes", icon: "shoes", module: "running" },
    ],
  },
  {
    label: "nav.groupHealth",
    items: [
      { href: "/cele", label: "nav.goals", icon: "goals" },
      { href: "/trendy", label: "nav.trends", icon: "trends" },
    ],
  },
  {
    label: "nav.groupTools",
    items: [
      { href: "/wiecej/kalkulatory", label: "nav.calculators", icon: "calculators" },
      { href: "/wiecej/profil", label: "nav.profile", icon: "profile" },
      { href: "/wiecej/polaczenia", label: "nav.connections", icon: "watch" },
      { href: "/wiecej/ustawienia", label: "nav.settings", icon: "settings" },
      { href: "/wiecej/katalog", label: "nav.catalog", icon: "catalog" },
      { href: "/wiecej/slownik", label: "calc.glossary.name", icon: "catalog" },
      { href: "/wiecej/dokumenty", label: "legal.screen.title", icon: "documents" },
    ],
  },
];

// Podgląd komponentów tylko w wersji deweloperskiej (przeglądy wyglądu).
const devItems: MoreItem[] = __DEV__ ? [{ href: "/komponenty", label: "preview.title", icon: "settings" }] : [];

function MoreGroup({ label, items }: { label: MessageKey | null; items: MoreItem[] }) {
  const { c } = useAppTheme();
  return (
    <View style={{ gap: space.sm }}>
      {label ? (
        <AppText variant="caption" tone="muted" accessibilityRole="header">
          {t(label)}
        </AppText>
      ) : null}
      <View
        style={{
          backgroundColor: c.surface,
          borderColor: c.line,
          borderWidth: borderWidth.hairline,
          borderRadius: radius.card,
          overflow: "hidden",
        }}
      >
        {items.map((item, index) => (
          <Link key={String(item.href)} href={item.href} asChild>
            <Pressable
              accessibilityRole="link"
              style={({ pressed }) => ({
                minHeight: layout.touch + space.md,
                flexDirection: "row",
                alignItems: "center",
                gap: space.md,
                paddingHorizontal: space.lg,
                backgroundColor: pressed ? c.zebra : "transparent",
                borderTopWidth: index === 0 ? 0 : borderWidth.hairline,
                borderTopColor: c.line,
              })}
            >
              <Icon name={item.icon} size={20} color={c.muted} />
              <AppText variant="label" style={{ flex: 1 }}>
                {t(item.label)}
              </AppText>
              <Icon name="chevronRight" size={18} color={c.muted} />
            </Pressable>
          </Link>
        ))}
      </View>
    </View>
  );
}

export default function MoreScreen() {
  const { modules } = useModules();
  // A strength plan written by a coach opens the entry even when the module was never chosen.
  const { on: strengthOn } = useStrengthOn();
  const shown = (module?: AppModule) => (module === "strength" ? strengthOn : isModuleVisible(modules, module));
  // Wyłączony moduł tylko znika z menu (adresy działają, dane zostają); grupa bez pozycji znika razem z nimi.
  const visible = groups
    .map((group) => ({ ...group, items: group.items.filter((item) => shown(item.module)) }))
    .filter((group) => group.items.length > 0);
  return (
    <Screen>
      <AppText tone="muted">{t("panel.more.lead")}</AppText>
      <GymInviteCard />
      {visible.map((group) => (
        <MoreGroup key={group.label} label={group.label} items={group.items} />
      ))}
      {devItems.length > 0 ? <MoreGroup label={null} items={devItems} /> : null}
    </Screen>
  );
}
