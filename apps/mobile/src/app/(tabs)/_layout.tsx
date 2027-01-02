import { useEffect } from "react";
import { router } from "expo-router";
import { BottomTabBar, Tabs, type BottomTabBarProps } from "expo-router/js-tabs";
import { Pressable, Text, View, useWindowDimensions, type ColorValue } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { fontSize, layout, radius, nativeFontFamily, space } from "@wydolni/ui-tokens";
import { t } from "@wydolni/ui-tokens/i18n";
import { isModuleVisible } from "@wydolni/core/app-modules";
import { Icon, type IconName } from "@/components/ui/Icon";
import { useReportTabBarHeight } from "@/components/ui/Toast";
import { useModules } from "@/lib/modules";
import { useAppTheme } from "@/theme";

/** The active tab has a soft pill behind its icon, so it is not told by colour alone. */
const TAB_PILL_WIDTH = 52;

function tabIcon(name: IconName) {
  return function TabIcon({ color, focused }: { color: ColorValue; focused: boolean }) {
    const { c } = useAppTheme();
    return (
      <View style={{ width: TAB_PILL_WIDTH, height: 28, borderRadius: radius.pill, alignItems: "center", justifyContent: "center", backgroundColor: focused ? c.accentSoft : "transparent" }}>
        <Icon name={name} size={24} color={color} />
      </View>
    );
  };
}

/** Pięć etykiet musi zmieścić się w jednej linii na 320–360 px przy największej czcionce systemowej. */
const TAB_LABEL_MAX_FONT_SCALE = 1.2;
/** Na 320 px „Kalendarz” i „Jedzenie” nie mieszczą się w 54 px komórki nawet przy 100% (#1746): zamiast „Kalend…” etykieta lekko się zmniejsza. */
const TAB_LABEL_MIN_SCALE = 0.75;
/** The library's bar is 49 px, but icon (28), label (up to 20 with a large system font) and item padding need more: without a bottom inset the label was cut. */
const TAB_BAR_HEIGHT = 58;

function TabLabel({ color, children }: { color: ColorValue; children: string }) {
  return (
    <Text
      numberOfLines={1}
      adjustsFontSizeToFit
      minimumFontScale={TAB_LABEL_MIN_SCALE}
      maxFontSizeMultiplier={TAB_LABEL_MAX_FONT_SCALE}
      style={{ color, fontFamily: nativeFontFamily.body.medium, fontSize: fontSize.sm, textAlign: "center", flexShrink: 0 }}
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
 * A route of the tabs without its own button. Not `href: null`: since Expo SDK 58 that closes the route, and
 * every link to it lands on Today.
 */
const NO_BUTTON = { tabBarButton: () => null, tabBarItemStyle: { display: "none" } } as const;

/** Back arrow on the screens opened from Today or Więcej: the bar below does not show where they belong. */
function BackButton() {
  const { c } = useAppTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t("common.back")}
      onPress={() => (router.canGoBack() ? router.back() : router.navigate("/"))}
      style={{ minWidth: layout.touch, minHeight: layout.touch, marginLeft: space.xs, alignItems: "center", justifyContent: "center" }}
    >
      <View style={{ transform: [{ rotate: "180deg" }] }}>
        <Icon name="chevronRight" size={24} color={c.ink} />
      </View>
    </Pressable>
  );
}
const SUBSCREEN = { ...NO_BUTTON, headerLeft: () => <BackButton /> } as const;

/**
 * Dolne zakładki: Dziś / Kalendarz / Jedzenie / Dziennik / Więcej (Kalendarz zajął miejsce Planu; kolejność jak na pasku web) (te same cele co w panelu web, ux-kierunek §4). Plan, Cele i Starty zostają trasami w zakładkach (adresy bez zmian), ale bez
 * przycisku na pasku: wchodzi się do nich z kart na Dziś i z „Więcej”.
 */
export default function TabsLayout() {
  const { c } = useAppTheme();
  const { bottom } = useSafeAreaInsets();
  const { width, height } = useWindowDimensions(); // sideways the library keeps its own low bar with the label next to the icon
  const { modules, ready } = useModules();
  // Żywienie wyłączone w modułach = zakładka znika z paska (trasa i dane zostają).
  const nutritionTab = !ready || isModuleVisible(modules, "nutrition");
  return (
    <Tabs
      backBehavior="history"
      tabBar={(props) => <MeasuredTabBar {...props} />}
      screenOptions={{
        tabBarActiveTintColor: c.accent,
        tabBarInactiveTintColor: c.muted,
        tabBarIconStyle: { width: TAB_PILL_WIDTH },
        tabBarStyle: { backgroundColor: c.surface, borderTopColor: c.line, ...(width > height ? {} : { height: TAB_BAR_HEIGHT + bottom }) },
        tabBarLabel: TabLabel,
        headerShadowVisible: false,
        headerTitleAlign: "left",
        headerTitleStyle: { fontFamily: nativeFontFamily.body.bold, fontSize: fontSize.xl },
      }}
    >
      <Tabs.Screen name="index" options={{ title: t("nav.today"), tabBarIcon: tabIcon("today") }} />
      <Tabs.Screen name="kalendarz" options={{ title: t("nav.calendar"), tabBarIcon: tabIcon("calendar") }} />
      <Tabs.Screen name="zywienie" options={{ title: t("nav.nutrition"), tabBarIcon: tabIcon("nutrition"), ...(nutritionTab ? {} : SUBSCREEN) }} />
      <Tabs.Screen name="dziennik" options={{ title: t("nav.journal"), tabBarIcon: tabIcon("journal") }} />
      <Tabs.Screen name="plan" options={{ title: t("nav.plan"), tabBarIcon: tabIcon("plan"), ...SUBSCREEN }} />
      <Tabs.Screen name="cele" options={{ title: t("nav.goals"), tabBarIcon: tabIcon("goals"), ...SUBSCREEN }} />
      <Tabs.Screen name="starty" options={{ title: t("nav.races"), tabBarIcon: tabIcon("races"), ...SUBSCREEN }} />
      <Tabs.Screen
        name="wiecej"
        options={{ title: t("nav.more"), tabBarIcon: tabIcon("more"), headerShown: false }}
      />
    </Tabs>
  );
}
