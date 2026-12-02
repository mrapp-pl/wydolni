import { Tabs } from "expo-router/js-tabs";
import { Text, type ColorValue } from "react-native";
import { fontSize, nativeFontFamily } from "@wydolni/ui-tokens";
import { t } from "@wydolni/ui-tokens/i18n";
import { Icon, type IconName } from "@/components/ui/Icon";
import { useAppTheme } from "@/theme";

function tabIcon(name: IconName) {
  return function TabIcon({ color }: { color: ColorValue }) {
    return <Icon name={name} size={24} color={color} />;
  };
}

/** Pięć etykiet musi zmieścić się w jednej linii na 320–360 px przy największej czcionce systemowej. */
const TAB_LABEL_MAX_FONT_SCALE = 1.2;

function TabLabel({ color, children }: { color: ColorValue; children: string }) {
  return (
    <Text
      numberOfLines={1}
      maxFontSizeMultiplier={TAB_LABEL_MAX_FONT_SCALE}
      style={{ color, fontFamily: nativeFontFamily.body.medium, fontSize: fontSize.sm, textAlign: "center" }}
    >
      {children}
    </Text>
  );
}

/**
 * Dolne zakładki: Dziś / Plan / Dziennik / Cele / Więcej (ta sama struktura co panel web). Starty zostają trasą
 * w zakładkach (`/starty`), ale bez przycisku na pasku — wchodzi się do nich z „Więcej”, z karty startu na Dziś
 * i z Planu (pasek mieści najwyżej 5 pozycji; lifestyle zagląda do Celów codziennie, starty planuje się rzadziej).
 */
export default function TabsLayout() {
  const { c } = useAppTheme();
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: c.accent,
        tabBarInactiveTintColor: c.muted,
        tabBarStyle: { borderTopColor: c.line },
        tabBarLabel: TabLabel,
        headerShadowVisible: false,
        headerTitleStyle: { fontFamily: nativeFontFamily.body.semibold },
      }}
    >
      <Tabs.Screen name="index" options={{ title: t("nav.today"), tabBarIcon: tabIcon("today") }} />
      <Tabs.Screen name="plan" options={{ title: t("nav.plan"), tabBarIcon: tabIcon("plan") }} />
      <Tabs.Screen name="dziennik" options={{ title: t("nav.journal"), tabBarIcon: tabIcon("journal") }} />
      <Tabs.Screen name="cele" options={{ title: t("nav.goals"), tabBarIcon: tabIcon("goals") }} />
      <Tabs.Screen name="starty" options={{ title: t("nav.races"), tabBarIcon: tabIcon("races"), href: null }} />
      <Tabs.Screen
        name="wiecej"
        options={{ title: t("nav.more"), tabBarIcon: tabIcon("more"), headerShown: false }}
      />
    </Tabs>
  );
}
