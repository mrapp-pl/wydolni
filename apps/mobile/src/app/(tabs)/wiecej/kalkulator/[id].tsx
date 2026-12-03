import { useEffect, type ComponentType } from "react";
import { Redirect, Stack, useLocalSearchParams } from "expo-router";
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
import { recordRecent } from "@/components/calc/recent";
import { isMobileCalcId, type MobileCalcId } from "@/components/calc/registry";
import { RunWalkPaceCalc } from "@/components/calc/RunWalkPaceCalc";
import { ShoeCostCalc } from "@/components/calc/ShoeCostCalc";
import { SpeedCalc } from "@/components/calc/SpeedCalc";
import { ProgressionCalc } from "@/components/calc/ProgressionCalc";
import { TimeConvertCalc } from "@/components/calc/TimeConvertCalc";
import { TreadmillSpeedCalc } from "@/components/calc/TreadmillSpeedCalc";
import { TrainingPacesCalc } from "@/components/calc/TrainingPacesCalc";
import { WindPaceCalc } from "@/components/calc/WindPaceCalc";
import { AppText } from "@/components/ui/AppText";
import { Screen } from "@/components/ui/Screen";
import { TextLink } from "@/components/ui/TextLink";
import { SITE_URL } from "@/lib/legal";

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
  useEffect(() => {
    if (isMobileCalcId(id)) void recordRecent(id);
  }, [id]);
  if (!isMobileCalcId(id)) return <Redirect href="/wiecej/kalkulatory" />;
  const Calc = CALC_COMPONENTS[id];
  return (
    <Screen keyboardShouldPersistTaps="handled">
      <Stack.Screen options={{ title: t(`calc.calculators.${id}.name`) }} />
      <Calc />
      <TextLink label={t("calc.common.method")} onPress={() => void openExternal(calcMethodUrl(MOBILE_CALC_SLUGS[id], SITE_URL))} />
      <AppText variant="caption" tone="muted">
        {t("calc.common.privacy")} {t("calc.common.disclaimer")}
      </AppText>
    </Screen>
  );
}
