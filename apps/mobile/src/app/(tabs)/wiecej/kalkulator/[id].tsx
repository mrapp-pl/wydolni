import { useCallback, useEffect, useState, type ComponentType } from "react";
import { Link, Redirect, Stack, useLocalSearchParams } from "expo-router";
import { Pressable, View } from "react-native";
import { calcMethodUrl, MOBILE_CALC_SLUGS } from "@wydolni/core/site";
import { t } from "@wydolni/ui-tokens/i18n";
import { openExternal } from "@/lib/openExternal";
import { AltitudePaceCalc } from "@/components/calc/AltitudePaceCalc";
import { CarboCalc } from "@/components/calc/CarboCalc";
import { CourseCalc } from "@/components/calc/CourseCalc";
import { CutoffCalc } from "@/components/calc/CutoffCalc";
import { GelsCalc } from "@/components/calc/GelsCalc";
import { HeatPaceCalc } from "@/components/calc/HeatPaceCalc";
import { HrZonesCalc } from "@/components/calc/HrZonesCalc";
import { PaceCalc } from "@/components/calc/PaceCalc";
import { PbGapCalc } from "@/components/calc/PbGapCalc";
import { PredictCalc } from "@/components/calc/PredictCalc";
import { readFavourites, recordRecent, toggleFavouriteCalc } from "@/components/calc/recent";
import { isMobileCalcId, MOBILE_CALC_GOAL, mobileCalcNeighbours, type MobileCalcId } from "@/components/calc/registry";
import { RunWalkPaceCalc } from "@/components/calc/RunWalkPaceCalc";
import { ShoeCostCalc } from "@/components/calc/ShoeCostCalc";
import { SpeedCalc } from "@/components/calc/SpeedCalc";
import { ProgressionCalc } from "@/components/calc/ProgressionCalc";
import { TimeConvertCalc } from "@/components/calc/TimeConvertCalc";
import { TreadmillSpeedCalc } from "@/components/calc/TreadmillSpeedCalc";
import { TrainingPacesCalc } from "@/components/calc/TrainingPacesCalc";
import { WindPaceCalc } from "@/components/calc/WindPaceCalc";
import { CalcPeekFrame } from "@/components/calc/CalcPeek";
import { AppText } from "@/components/ui/AppText";
import { Icon } from "@/components/ui/Icon";
import { Screen } from "@/components/ui/Screen";
import { TextLink } from "@/components/ui/TextLink";
import { SITE_URL } from "@/lib/legal";
import { useAppTheme } from "@/theme";
import { borderWidth, layout, radius, space } from "@wydolni/ui-tokens";

const CALC_COMPONENTS: Record<MobileCalcId, ComponentType> = {
  pace: PaceCalc,
  predict: PredictCalc,
  trainingPaces: TrainingPacesCalc,
  hrZones: HrZonesCalc,
  pbGap: PbGapCalc,
  speed: SpeedCalc,
  treadmillSpeed: TreadmillSpeedCalc,
  course: CourseCalc,
  progression: ProgressionCalc,
  timeConvert: TimeConvertCalc,
  carbo: CarboCalc,
  gels: GelsCalc,
  runWalkPace: RunWalkPaceCalc,
  shoeCost: ShoeCostCalc,
  cutoff: CutoffCalc,
  heat: HeatPaceCalc,
  altitudePace: AltitudePaceCalc,
  wind: WindPaceCalc,
};

/** Jeden kalkulator; tytuł ustawiamy tu, żeby nie zmieniać wspólnego układu „Więcej”. */
export default function CalculatorScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { c } = useAppTheme();
  const [favourite, setFavourite] = useState(false);
  useEffect(() => {
    if (!isMobileCalcId(id)) return;
    void recordRecent(id);
    void readFavourites().then((list) => setFavourite(list.includes(id)));
  }, [id]);
  const toggle = useCallback(() => {
    if (isMobileCalcId(id)) void toggleFavouriteCalc(id).then((list) => setFavourite(list.includes(id)));
  }, [id]);
  if (!isMobileCalcId(id)) return <Redirect href="/wiecej/kalkulatory" />;
  const Calc = CALC_COMPONENTS[id];
  return (
    <CalcPeekFrame>
      {(scroll) => (
        <Screen keyboardShouldPersistTaps="handled" {...scroll}>
          <Stack.Screen
            options={{
              title: t(`calc.calculators.${id}.name`),
              headerRight: () => (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={favourite ? t("calc.hub.favouriteRemove") : t("calc.hub.favouriteAdd")}
                  accessibilityState={{ selected: favourite }}
                  onPress={toggle}
                  hitSlop={8}
                  style={{ minWidth: 44, minHeight: 44, alignItems: "center", justifyContent: "center" }}
                >
                  <Icon name={favourite ? "starFilled" : "star"} size={22} color={favourite ? c.accent : c.muted} />
                </Pressable>
              ),
            }}
          />
          <Link href="/wiecej/kalkulatory" asChild>
            <Pressable accessibilityRole="link" style={{ minHeight: layout.touch, flexDirection: "row", alignItems: "center", gap: space.xs, alignSelf: "flex-start" }}>
              <View style={{ transform: [{ rotate: "180deg" }] }}>
                <Icon name="chevronRight" size={18} color={c.muted} />
              </View>
              <AppText variant="label" tone="muted">
                {t("calc.hub.backToGoal", { goal: t(`calc.hub.goals.${MOBILE_CALC_GOAL[id]}.name`) })}
              </AppText>
            </Pressable>
          </Link>
          <Calc />
          <View style={{ gap: space.sm }}>
            <AppText variant="label" tone="muted" accessibilityRole="header">
              {t("calc.hub.neighboursLabel")}
            </AppText>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
              {mobileCalcNeighbours(id).map((next) => (
                <Link key={next} href={{ pathname: "/wiecej/kalkulator/[id]", params: { id: next } }} asChild>
                  <Pressable
                    accessibilityRole="link"
                    style={({ pressed }) => ({ minHeight: layout.touch, justifyContent: "center", paddingHorizontal: space.lg, borderRadius: radius.pill, borderWidth: borderWidth.hairline, borderColor: c.line, backgroundColor: pressed ? c.zebra : c.surface })}
                  >
                    <AppText variant="caption">{t(`calc.calculators.${next}.name`)}</AppText>
                  </Pressable>
                </Link>
              ))}
            </View>
          </View>
          <TextLink label={t("calc.common.method")} onPress={() => void openExternal(calcMethodUrl(MOBILE_CALC_SLUGS[id], SITE_URL))} />
          <AppText variant="caption" tone="muted">
            {t("calc.common.privacy")} {t("calc.common.disclaimer")}
          </AppText>
        </Screen>
      )}
    </CalcPeekFrame>
  );
}
