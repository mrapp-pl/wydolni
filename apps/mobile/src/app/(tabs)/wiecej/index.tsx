import { Link, type Href } from "expo-router";
import { Pressable, View } from "react-native";
import { borderWidth, layout, radius, space } from "@wydolni/ui-tokens";
import { t, type MessageKey } from "@wydolni/ui-tokens/i18n";
import { AppText } from "@/components/ui/AppText";
import { Icon, type IconName } from "@/components/ui/Icon";
import { Screen } from "@/components/ui/Screen";
import { useAppTheme } from "@/theme";

const items: { href: Href; label: MessageKey; icon: IconName }[] = [
  { href: "/plan", label: "nav.plan", icon: "plan" },
  { href: "/cele", label: "nav.goals", icon: "goals" },
  { href: "/starty", label: "nav.races", icon: "races" },
  { href: "/trendy", label: "nav.trends", icon: "trends" },
  { href: "/wiecej/buty", label: "nav.shoes", icon: "shoes" },
  { href: "/wiecej/kalkulatory", label: "nav.calculators", icon: "calculators" },
  { href: "/wiecej/katalog", label: "nav.catalog", icon: "catalog" },
  { href: "/wiecej/slownik", label: "calc.glossary.name", icon: "catalog" },
  { href: "/wiecej/profil", label: "nav.profile", icon: "profile" },
  { href: "/wiecej/ustawienia", label: "nav.settings", icon: "settings" },
  { href: "/wiecej/dokumenty", label: "legal.screen.title", icon: "documents" },
];

// Podgląd komponentów tylko w wersji deweloperskiej (przeglądy wyglądu).
const devItems: typeof items = __DEV__ ? [{ href: "/komponenty", label: "preview.title", icon: "settings" }] : [];

export default function MoreScreen() {
  const { c } = useAppTheme();
  return (
    <Screen>
      <AppText tone="muted">{t("panel.more.lead")}</AppText>
      <View
        style={{
          backgroundColor: c.surface,
          borderColor: c.line,
          borderWidth: borderWidth.hairline,
          borderRadius: radius.card,
          overflow: "hidden",
        }}
      >
        {[...items, ...devItems].map((item, index) => (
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
    </Screen>
  );
}
