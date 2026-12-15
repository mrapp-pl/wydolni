import { useEffect, useState } from "react";
import { View } from "react-native";
import { createWellnessRepo } from "@wydolni/data/wellness";
import { t } from "@wydolni/ui-tokens/i18n";
import { store } from "@/lib/data";
import { AppText } from "@/components/ui/AppText";
import { Card } from "@/components/ui/Card";
import { ErrorText } from "@/components/ui/ErrorText";
import { Segmented } from "@/components/ui/Segmented";

const wellness = createWellnessRepo(store);
const SCALE = ["1", "2", "3", "4", "5"] as const;
type Field = "mood" | "energy";
type Scale = (typeof SCALE)[number];

/**
 * Mood and energy for today in two taps (same scale and wording as the web card). Health data: the caller renders
 * it only with the health consent. A tap saves at once; a failed write shows an error and keeps the old value.
 */
export function MoodCard({ today }: { today: string }) {
  const [values, setValues] = useState<Record<Field, number | null>>({ mood: null, energy: null });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    let alive = true;
    wellness.getDay(today).then(
      (row) => {
        if (alive) setValues({ mood: row?.mood ?? null, energy: row?.energy ?? null });
      },
      () => undefined, // optional card: without data the scales simply start empty
    );
    return () => {
      alive = false;
    };
  }, [today]);

  async function pick(field: Field, v: Scale) {
    if (saving) return;
    setSaving(true);
    setError(false);
    setSaved(false);
    try {
      await wellness.saveDay(today, { [field]: Number(v) });
      setValues((cur) => ({ ...cur, [field]: Number(v) }));
      setSaved(true);
    } catch {
      setError(true);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card>
      <AppText variant="title">{t("dashboard.mood.title")}</AppText>
      {(["mood", "energy"] as const).map((field) => {
        const value = values[field];
        return (
          <View key={field}>
            <Segmented
              label={value === null ? t(`goals.mood.${field}`) : `${t(`goals.mood.${field}`)} · ${t(`goals.mood.scale.s${value}` as "goals.mood.scale.s1")}`}
              value={value === null ? ("" as Scale) : (String(value) as Scale)}
              options={SCALE.map((s) => ({ value: s, label: s }))}
              onChange={(v) => pick(field, v)}
            />
          </View>
        );
      })}
      {error ? <ErrorText>{t("common.saveError")}</ErrorText> : saved ? <AppText variant="caption" tone="muted" accessibilityLiveRegion="polite">{t("goals.mood.saved")}</AppText> : null}
    </Card>
  );
}
