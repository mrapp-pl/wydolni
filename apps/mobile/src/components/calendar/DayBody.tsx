// Weight and sleep of one day inside the phone's calendar day sheet (own health data: the caller shows it only with the
// health consent and only for a day that has begun). Writes the same `wellness_days` row as the web sheet; parsing, ranges
// and "only a changed field is saved" live in @wydolni/core/wellness.

import { useCallback, useEffect, useState } from "react";
import { View } from "react-native";
import { WEIGHT_RANGE_KG, parseWeightSleep, sleepFieldText } from "@wydolni/core/wellness";
import { loadCalendarDay } from "@wydolni/data/calendar-day-load";
import { createNutritionRepo } from "@wydolni/data/nutrition";
import { createWellnessRepo } from "@wydolni/data/wellness";
import { space } from "@wydolni/ui-tokens";
import { t } from "@wydolni/ui-tokens/i18n";
import { fmt } from "@/components/nutrition/parts";
import { AppText } from "@/components/ui/AppText";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { LoadingState } from "@/components/ui/LoadingState";
import { useToast } from "@/components/ui/Toast";
import { store } from "@/lib/data";

type Body = { weightKg: number | null; sleepMinutes: number | null };

const weightText = (kg: number | null) => (kg === null ? "" : fmt(kg, 2).replace(/\s/g, ""));

export function DayBody({ day, onSaved }: { day: string; onSaved: () => void }) {
  const toast = useToast();
  const [body, setBody] = useState<Body | null>(null);
  const [failed, setFailed] = useState(false);
  const [version, setVersion] = useState(0);
  const [texts, setTexts] = useState({ weight: "", sleep: "" });
  const [initial, setInitial] = useState({ weight: "", sleep: "" });
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    loadCalendarDay({ nutrition: createNutritionRepo(store), wellness: createWellnessRepo(store) }, day, true).then(
      (d) => {
        if (cancelled || !d.body) return;
        const next = { weight: weightText(d.body.weightKg), sleep: sleepFieldText(d.body.sleepMinutes) };
        setBody(d.body);
        setInitial(next);
        setTexts(next);
      },
      () => {
        if (!cancelled) setFailed(true);
      },
    );
    return () => {
      cancelled = true;
    };
  }, [day, version]);

  const { values, errors } = parseWeightSleep(texts, initial);

  const save = useCallback(async () => {
    setSubmitted(true);
    setSaveFailed(false);
    if (errors.weight || errors.sleep || Object.keys(values).length === 0) return;
    setBusy(true);
    try {
      await createWellnessRepo(store).saveDay(day, values);
      setSubmitted(false);
      toast.show({ message: t("nutrition.saved") });
      setVersion((v) => v + 1);
      onSaved();
    } catch {
      setSaveFailed(true);
    } finally {
      setBusy(false);
    }
  }, [day, errors.sleep, errors.weight, onSaved, toast, values]);

  if (failed) {
    return (
      <Button
        variant="secondary"
        label={t("common.retry")}
        onPress={() => {
          setFailed(false);
          setVersion((v) => v + 1);
        }}
      />
    );
  }
  if (!body) return <LoadingState />;

  const weightError = errors.weight === "range" ? t("nutrition.errors.range", WEIGHT_RANGE_KG) : errors.weight ? t("nutrition.errors.number") : undefined;
  return (
    <View style={{ gap: space.md }}>
      <AppText variant="title" accessibilityRole="header">
        {t("nutrition.calendar.day.body")}
      </AppText>
      <Field
        numeric
        label={t("nutrition.wellness.weight")}
        value={texts.weight}
        onChangeText={(text) => setTexts((v) => ({ ...v, weight: text }))}
        keyboardType="decimal-pad"
        error={submitted ? weightError : undefined}
      />
      <Field
        numeric
        label={t("nutrition.calendar.day.sleepField")}
        value={texts.sleep}
        onChangeText={(text) => setTexts((v) => ({ ...v, sleep: text }))}
        keyboardType="numbers-and-punctuation"
        returnKeyType="done"
        error={submitted && errors.sleep ? t("nutrition.errors.sleep") : undefined}
      />
      {body.weightKg !== null || body.sleepMinutes !== null ? (
        <AppText variant="caption" tone="muted">
          {t("nutrition.calendar.day.hint")}
        </AppText>
      ) : null}
      {saveFailed ? (
        <AppText tone="bad" accessibilityLiveRegion="polite">
          {t("common.saveError")}
        </AppText>
      ) : null}
      <Button label={t("nutrition.calendar.day.save")} onPress={() => void save()} disabled={busy} />
    </View>
  );
}
