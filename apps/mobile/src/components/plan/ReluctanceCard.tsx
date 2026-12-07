import { useState } from "react";
import { View } from "react-native";
import { space } from "@wydolni/ui-tokens";
import {
  ENERGY_OPTIONS,
  TIME_OPTIONS,
  WEATHER_OPTIONS,
  todayDecision,
  type EnergyLevel,
  type TimeAvailable,
  type WeatherLevel,
} from "@wydolni/core/today-decision";
import { t } from "@wydolni/ui-tokens/i18n";
import { AppText } from "@/components/ui/AppText";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Segmented } from "@/components/ui/Segmented";

/**
 * "Nie chce mi się": three questions → one decision for today, from the table in `@wydolni/core/today-decision`
 * (same card as on the web panel). Nothing is saved, no AI, no health data.
 */
export function ReluctanceCard() {
  const [open, setOpen] = useState(false);
  const [time, setTime] = useState<TimeAvailable>("short");
  const [energy, setEnergy] = useState<EnergyLevel>("low");
  const [weather, setWeather] = useState<WeatherLevel>("good");

  if (!open) {
    return <Button label={t("dashboard.reluctance.open")} variant="secondary" onPress={() => setOpen(true)} accessibilityState={{ expanded: false }} />;
  }

  const decision = todayDecision(time, energy, weather);
  return (
    <Card>
      <AppText variant="title">{t("dashboard.reluctance.title")}</AppText>
      <AppText tone="muted">{t("dashboard.reluctance.lead")}</AppText>
      <Segmented
        label={t("dashboard.reluctance.time")}
        value={time}
        onChange={setTime}
        options={TIME_OPTIONS.map((v) => ({ value: v, label: t(`dashboard.reluctance.timeOption.${v}`) }))}
      />
      <Segmented
        label={t("dashboard.reluctance.energy")}
        value={energy}
        onChange={setEnergy}
        options={ENERGY_OPTIONS.map((v) => ({ value: v, label: t(`dashboard.reluctance.energyOption.${v}`) }))}
      />
      <Segmented
        label={t("dashboard.reluctance.weather")}
        value={weather}
        onChange={setWeather}
        options={WEATHER_OPTIONS.map((v) => ({ value: v, label: t(`dashboard.reluctance.weatherOption.${v}`) }))}
      />
      <View accessibilityLiveRegion="polite" style={{ gap: space.xs }}>
        <AppText variant="caption" tone="muted">{t("dashboard.reluctance.result")}</AppText>
        <AppText variant="label">{decision.message}</AppText>
      </View>
      <Button label={t("dashboard.reluctance.close")} variant="ghost" onPress={() => setOpen(false)} />
    </Card>
  );
}
