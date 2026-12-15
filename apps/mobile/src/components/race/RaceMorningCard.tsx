// Phone twin of the web tool "Race morning": wake-up, leave, arrive, warm-up and pen times counted back from the
// start time saved on the race. All times come from core `raceMorningFromText`; logistics only, no advice.

import { useState } from "react";
import { View } from "react-native";
import { RACE_MORNING_DEFAULTS, RACE_MORNING_RANGE, parseRaceMorningMinutes, raceMorningFromText } from "@wydolni/core/race-morning";
import { space } from "@wydolni/ui-tokens";
import { t } from "@wydolni/ui-tokens/i18n";
import { AppText } from "@/components/ui/AppText";
import { Card } from "@/components/ui/Card";
import { Field } from "@/components/ui/Field";
import { DIGITS_WITH_PUNCTUATION } from "@/components/ui/keyboard";

const BASE = "calc.raceMorning";

export function RaceMorningCard({ startTime }: { startTime: string | null }) {
  const R = RACE_MORNING_RANGE;
  const [travel, setTravel] = useState("");
  const [prep, setPrep] = useState(String(RACE_MORNING_DEFAULTS.prepMin));
  const [venue, setVenue] = useState(String(RACE_MORNING_DEFAULTS.venueMin));
  const [warmup, setWarmup] = useState(String(RACE_MORNING_DEFAULTS.warmupMin));

  const plan = startTime ? raceMorningFromText({ start: startTime, travel, prep, venue, warmup }) : null;
  const err = (text: string, range: { min: number; max: number }) =>
    text.trim() !== "" && parseRaceMorningMinutes(text, range) === null
      ? t(`${BASE}.minutesError`, { min: String(range.min), max: String(range.max) })
      : undefined;
  const minuteField = (label: string, value: string, set: (v: string) => void, range: { min: number; max: number }, hint?: string) => (
    <Field label={label} hint={hint} numeric keyboardType={DIGITS_WITH_PUNCTUATION} maxLength={3} value={value} onChangeText={set} error={err(value, range)} />
  );

  return (
    <Card>
      <AppText variant="title" accessibilityRole="header">
        {t(`${BASE}.title`)}
      </AppText>
      {startTime ? (
        <>
          {minuteField(t(`${BASE}.travel`), travel, setTravel, R.travelMin)}
          {minuteField(t(`${BASE}.prep`), prep, setPrep, R.prepMin)}
          {minuteField(t(`${BASE}.venue`), venue, setVenue, R.venueMin, t(`${BASE}.venueHint`))}
          {minuteField(t(`${BASE}.warmup`), warmup, setWarmup, R.warmupMin)}
          {plan ? (
            <>
              {plan.map((s) => {
                const clock = s.previousDay ? `${s.clock.slice(0, 5)} (${t(`${BASE}.previousDay`)})` : s.clock.slice(0, 5);
                const before = s.minutesBefore > 0 ? t(`${BASE}.before`, { minutes: String(s.minutesBefore) }) : null;
                return (
                  <View
                    key={s.id}
                    accessible
                    accessibilityLabel={[t(`${BASE}.steps.${s.id}`), clock, before].filter(Boolean).join(", ")}
                    style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: space.sm }}
                  >
                    <AppText>{t(`${BASE}.steps.${s.id}`)}</AppText>
                    <AppText variant="number">{clock}</AppText>
                  </View>
                );
              })}
              <AppText variant="caption" tone="muted">
                {t(`${BASE}.note`)}
              </AppText>
            </>
          ) : (
            <AppText tone="muted">{t(`${BASE}.empty`)}</AppText>
          )}
        </>
      ) : (
        <AppText tone="muted">{t(`${BASE}.empty`)}</AppText>
      )}
    </Card>
  );
}
