// Phone entry for the day's resting HR, HRV, readiness and steps (own health data, shown only with the health consent).
// Parsing and ranges live in @wydolni/core/wellness; an empty field is left out of the save so it never wipes an imported value.

import { useState } from "react";
import { View } from "react-native";
import { formatDecimalTrim } from "@wydolni/core/calculators";
import { WELLNESS_DAY_RANGES, parseWellnessDayInput, type WellnessDayField } from "@wydolni/core/wellness";
import type { WellnessRepo, WellnessDay } from "@wydolni/data/wellness";
import { space } from "@wydolni/ui-tokens";
import { t } from "@wydolni/ui-tokens/i18n";
import { AppText } from "@/components/ui/AppText";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Field } from "@/components/ui/Field";
import { useToast } from "@/components/ui/Toast";

const FIELDS: { key: WellnessDayField; label: string; row: keyof WellnessDay; decimal?: boolean }[] = [
  { key: "resting_hr", label: "nutrition.wellness.rhr", row: "resting_hr" },
  { key: "hrv_ms", label: "nutrition.wellness.hrv", row: "hrv_ms", decimal: true },
  { key: "readiness", label: "nutrition.wellness.readiness", row: "readiness" },
  { key: "steps", label: "nutrition.wellness.steps", row: "steps" },
];

const toText = (v: unknown) => (typeof v === "number" ? formatDecimalTrim(v, 1) : "");

type Props = { day: string; row: WellnessDay | null; repo: WellnessRepo; onSaved: () => void };

export function WellnessDayCard({ day, row, repo, onSaved }: Props) {
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [texts, setTexts] = useState<Record<WellnessDayField, string>>(() => initial(row));
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);
  const { values, errors } = parseWellnessDayInput(texts);

  async function save() {
    setSubmitted(true);
    if (Object.keys(errors).length > 0) return;
    setBusy(true);
    try {
      if (Object.keys(values).length > 0) await repo.saveDay(day, values);
      setSubmitted(false);
      toast.show({ message: t("nutrition.saved") });
      onSaved();
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <AppText variant="title" accessibilityRole="header">
        {t("nutrition.wellness.dayDataTitle")}
      </AppText>
      {!open ? (
        <Button label={t("nutrition.wellness.dayDataOpen")} variant="secondary" accessibilityState={{ expanded: false }} onPress={() => setOpen(true)} />
      ) : (
        <View style={{ gap: space.md }}>
          <AppText tone="muted">{t("nutrition.wellness.dayDataHint")}</AppText>
          {FIELDS.map((f) => {
            const err = errors[f.key];
            const { min, max } = WELLNESS_DAY_RANGES[f.key];
            return (
              <Field
                key={f.key}
                numeric
                label={t(f.label as "nutrition.wellness.rhr")}
                value={texts[f.key]}
                onChangeText={(text) => setTexts((prev) => ({ ...prev, [f.key]: text }))}
                keyboardType={f.decimal ? "decimal-pad" : "number-pad"}
                error={submitted && err ? (err === "range" ? t("nutrition.errors.range", { min, max }) : t("nutrition.errors.number")) : undefined}
              />
            );
          })}
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.md }}>
            <Button label={t("nutrition.wellness.save")} onPress={() => void save()} disabled={busy} />
            <Button label={t("nutrition.wellness.dayDataHide")} variant="ghost" accessibilityState={{ expanded: true }} onPress={() => setOpen(false)} />
          </View>
        </View>
      )}
    </Card>
  );
}

function initial(row: WellnessDay | null): Record<WellnessDayField, string> {
  return Object.fromEntries(FIELDS.map((f) => [f.key, toText(row?.[f.row])])) as Record<WellnessDayField, string>;
}
