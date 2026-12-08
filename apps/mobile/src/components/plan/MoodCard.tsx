import { useState } from "react";
import { View } from "react-native";
import { space } from "@wydolni/ui-tokens";
import { createWellnessRepo, type WellnessDay } from "@wydolni/data/wellness";
import { t } from "@wydolni/ui-tokens/i18n";
import { store } from "@/lib/data";
import { AppText } from "@/components/ui/AppText";
import { Card } from "@/components/ui/Card";
import { ErrorText } from "@/components/ui/ErrorText";
import { Segmented } from "@/components/ui/Segmented";

const wellness = createWellnessRepo(store);
const SCALE = ["1", "2", "3", "4", "5"] as const;
const OPTIONS = SCALE.map((v) => ({ value: v, label: v }));
type Field = "mood" | "energy";

/**
 * Mood and energy in two taps (same card and strings as on the web Today). Own health data, so the caller shows it
 * only with the health-data consent. A tap saves today's value into the wellness day and shows it selected.
 */
export function MoodCard({ today, row, onSaved }: { today: string; row: Pick<WellnessDay, "mood" | "energy"> | null; onSaved: () => void }) {
  const [local, setLocal] = useState<Partial<Record<Field, number>>>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);
  const [saved, setSaved] = useState(false);

  const save = async (field: Field, value: number) => {
    if (saving) return;
    setSaving(true);
    setError(false);
    try {
      await wellness.saveDay(today, { [field]: value });
      setLocal((cur) => ({ ...cur, [field]: value }));
      setSaved(true);
      onSaved();
    } catch {
      setSaved(false);
      setError(true);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card>
      <AppText variant="title" accessibilityRole="header">
        {t("dashboard.mood.title")}
      </AppText>
      {(["mood", "energy"] as const).map((field) => {
        const value = local[field] ?? row?.[field] ?? null;
        return (
          <View key={field} style={{ gap: space.xs }}>
            <Segmented
              label={t(`goals.mood.${field}`)}
              value={value === null ? "" : String(value)}
              options={OPTIONS}
              onChange={(v) => void save(field, Number(v))}
            />
            {value !== null ? <AppText tone="muted">{t(`goals.mood.scale.s${value}` as "goals.mood.scale.s1")}</AppText> : null}
          </View>
        );
      })}
      {error ? <ErrorText>{t("common.saveError")}</ErrorText> : saved ? <AppText tone="muted" accessibilityLiveRegion="polite">{t("goals.mood.saved")}</AppText> : null}
    </Card>
  );
}
