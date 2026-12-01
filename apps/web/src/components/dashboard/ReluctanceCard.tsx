"use client";

import { useState } from "react";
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
import { Segmented } from "@/components/calc/fields";
import { SectionTitle } from "@/components/plan/ui";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";

/** „Nie chce mi się”: trzy pytania → jedna decyzja na dziś (tabela w core, bez AI i bez zapisu odpowiedzi). */
export function ReluctanceCard() {
  const [open, setOpen] = useState(false);
  const [time, setTime] = useState<TimeAvailable>("short");
  const [energy, setEnergy] = useState<EnergyLevel>("low");
  const [weather, setWeather] = useState<WeatherLevel>("good");

  if (!open) {
    return (
      <div>
        <Button type="button" variant="secondary" onClick={() => setOpen(true)} aria-expanded={false}>
          {t("dashboard.reluctance.open")}
        </Button>
      </div>
    );
  }

  const decision = todayDecision(time, energy, weather);
  return (
    <Card className="flex flex-col gap-3">
      <SectionTitle>{t("dashboard.reluctance.title")}</SectionTitle>
      <p className="max-w-prose text-md text-muted">{t("dashboard.reluctance.lead")}</p>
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
      <div aria-live="polite" className="flex flex-col gap-2 rounded-control bg-zebra px-3 py-3">
        <p className="text-sm font-medium text-muted">{t("dashboard.reluctance.result")}</p>
        <p className="text-md font-semibold text-ink">{decision.message}</p>
      </div>
      <div className="flex flex-wrap gap-2">
        {decision.kind === "minimum" || decision.kind === "walk" ? (
          <ButtonLink href="/narzedzia/marszobieg" size="sm">
            {t("dashboard.reluctance.timer")}
          </ButtonLink>
        ) : null}
        <Button type="button" variant="ghost" size="sm" onClick={() => setOpen(false)}>
          {t("dashboard.reluctance.close")}
        </Button>
      </div>
    </Card>
  );
}
