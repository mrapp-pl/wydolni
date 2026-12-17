import { useEffect } from "react";
import { BottomTabBar, Tabs, type BottomTabBarProps } from "expo-router/js-tabs";
import { Text, View, type ColorValue } from "react-native";
import { fontSize, nativeFontFamily } from "@wydolni/ui-tokens";
import { t } from "@wydolni/ui-tokens/i18n";
import { isModuleVisible } from "@wydolni/core/app-modules";
import { Icon, type IconName } from "@/components/ui/Icon";
import { useReportTabBarHeight } from "@/components/ui/Toast";
import { useModules } from "@/lib/modules";
import { useAppTheme } from "@/theme";

function tabIcon(name: IconName) {
  return function TabIcon({ color }: { color: ColorValue }) {
    return <Icon name={name} size={24} color={color} />;
  };
}

/** Pięć etykiet musi zmieścić się w jednej linii na 320–360 px przy największej czcionce systemowej. */
const TAB_LABEL_MAX_FONT_SCALE = 1.2;
/** Na 320 px „Kalendarz” i „Jedzenie” nie mieszczą się w 54 px komórki nawet przy 100% (#1746): zamiast „Kalend…” etykieta lekko się zmniejsza. */
const TAB_LABEL_MIN_SCALE = 0.75;

function TabLabel({ color, children }: { color: ColorValue; children: string }) {
  return (
    <Text
      numberOfLines={1}
      adjustsFontSizeToFit
      minimumFontScale={TAB_LABEL_MIN_SCALE}
      maxFontSizeMultiplier={TAB_LABEL_MAX_FONT_SCALE}
      style={{ color, fontFamily: nativeFontFamily.body.medium, fontSize: fontSize.sm, textAlign: "center" }}
    >
      {children}
    </Text>
  );
}

/** Pasek zakładek, który zgłasza swoją wysokość toastowi (i zeruje ją, gdy znika), żeby toast leżał tuż nad nim. */
function MeasuredTabBar(props: BottomTabBarProps) {
  const report = useReportTabBarHeight();
  useEffect(() => () => report(0), [report]);
  return (
    <View onLayout={(e) => report(e.nativeEvent.layout.height)}>
      <BottomTabBar {...props} />
    </View>
  );
}

/**
 * Dolne zakładki: Dziś / Kalendarz / Jedzenie / Dziennik / Więcej (Kalendarz zajął miejsce Planu; kolejność jak na pasku web) (te same cele co w panelu web, ux-kierunek §4). Plan, Cele i Starty zostają trasami w zakładkach (adresy bez zmian), ale bez
 * przycisku na pasku: wchodzi się do nich z kart na Dziś i z „Więcej”.
 */
export default function TabsLayout() {
  const { c } = useAppTheme();
  const { modules, ready } = useModules();
  // Żywienie wyłączone w modułach = zakładka znika z paska (trasa i dane zostają).
  const nutritionTab = !ready || isModuleVisible(modules, "nutrition");
  return (
    <Tabs
      tabBar={(props) => <MeasuredTabBar {...props} />}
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
      <Tabs.Screen name="kalendarz" options={{ title: t("nav.calendar"), tabBarIcon: tabIcon("calendar") }} />
      <Tabs.Screen name="zywienie" options={{ title: t("nav.nutrition"), tabBarIcon: tabIcon("nutrition"), ...(nutritionTab ? {} : { href: null }) }} />
      <Tabs.Screen name="dziennik" options={{ title: t("nav.journal"), tabBarIcon: tabIcon("journal") }} />
      <Tabs.Screen name="plan" options={{ title: t("nav.plan"), tabBarIcon: tabIcon("plan"), href: null }} />
      <Tabs.Screen name="cele" options={{ title: t("nav.goals"), tabBarIcon: tabIcon("goals"), href: null }} />
      <Tabs.Screen name="starty" options={{ title: t("nav.races"), tabBarIcon: tabIcon("races"), href: null }} />
      <Tabs.Screen
        name="wiecej"
        options={{ title: t("nav.more"), tabBarIcon: tabIcon("more"), headerShown: false }}
      />
    </Tabs>
  );
}
