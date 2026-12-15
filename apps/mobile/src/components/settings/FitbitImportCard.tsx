import { useState } from "react";
import { View } from "react-native";
import { previewFitbitTexts, wellnessValuesFromRow, type HealthImportPreview } from "@wydolni/core/health-import-preview";
import { createWellnessRepo } from "@wydolni/data/wellness";
import { space } from "@wydolni/ui-tokens";
import { t, type MessageKey } from "@wydolni/ui-tokens/i18n";
import { store } from "@/lib/data";
import { AppText } from "@/components/ui/AppText";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ErrorText } from "@/components/ui/ErrorText";
import { Segmented } from "@/components/ui/Segmented";
import { Preview } from "./GarminImportCard";
import { pickGarminTexts } from "./garminFiles";

const P = "settings.connections.fitbitImport";
const G = "settings.connections.garminImport";
const repo = createWellnessRepo(store);

type State =
  | { kind: "idle" }
  | { kind: "reading" }
  | { kind: "preview"; preview: HealthImportPreview; names: string[]; unrecognized: string[] }
  | { kind: "saving" }
  | { kind: "saved"; days: number }
  | { kind: "error"; message: string };

/** Fitbit (Google Takeout) JSON files picked on the phone → preview → save (#2106). Nothing is saved before "Zapisz". */
export function FitbitImportCard({ onSaved }: { onSaved?: () => void } = {}) {
  const [unit, setUnit] = useState<"kg" | "lb">("kg");
  const [state, setState] = useState<State>({ kind: "idle" });

  async function pick() {
    setState({ kind: "reading" });
    try {
      const files = await pickGarminTexts();
      if (!files) return setState({ kind: "idle" });
      const existing = await repo.range("0000-01-01", "9999-12-31");
      const { preview, unreadable, unrecognized } = previewFitbitTexts(files.filter((f) => !f.failed), existing, unit);
      setState({ kind: "preview", preview, names: [...unreadable, ...files.filter((f) => f.failed).map((f) => f.name)], unrecognized });
    } catch {
      setState({ kind: "error", message: t(`${G}.saveError` as MessageKey) });
    }
  }

  async function confirm(preview: HealthImportPreview) {
    setState({ kind: "saving" });
    try {
      // 'health' is the existing data_source value for user-supplied health files (no schema change).
      for (const row of preview.rows) await repo.saveDay(row.day, wellnessValuesFromRow(row), "health");
      setState({ kind: "saved", days: preview.days });
      onSaved?.();
    } catch {
      setState({ kind: "error", message: t(`${G}.saveError` as MessageKey) });
    }
  }

  const busy = state.kind === "reading" || state.kind === "saving";
  return (
    <Card>
      <AppText variant="title">{t(`${P}.title` as MessageKey)}</AppText>
      <AppText tone="muted">{t(`${P}.leadPhone` as MessageKey)}</AppText>
      <Segmented
        label={t(`${P}.unit` as MessageKey)}
        value={unit}
        options={[
          { value: "kg", label: t(`${P}.unitKg` as MessageKey) },
          { value: "lb", label: t(`${P}.unitLb` as MessageKey) },
        ]}
        onChange={(next) => {
          setUnit(next);
          setState({ kind: "idle" });
        }}
      />
      <AppText variant="caption" tone="muted">{t(`${P}.unitHint` as MessageKey)}</AppText>
      <Button variant="secondary" label={t(`${P}.choose` as MessageKey)} onPress={() => void pick()} disabled={busy} />
      <View accessibilityLiveRegion="polite" style={{ gap: space.md }}>
        {busy ? <AppText tone="muted">{t(`${G}.saving` as MessageKey)}</AppText> : null}
        {state.kind === "error" ? <ErrorText>{state.message}</ErrorText> : null}
        {state.kind === "saved" ? <AppText tone="ok" accessibilityLiveRegion="polite">{t(`${G}.saved` as MessageKey, { days: state.days })}</AppText> : null}
        {state.kind === "preview" ? (
          <Preview
            preview={state.preview}
            names={state.names}
            unrecognized={state.unrecognized}
            fieldsLine={t(`${P}.fields` as MessageKey, {
              sleep: state.preview.fieldCounts.sleep_minutes,
              rhr: state.preview.fieldCounts.resting_hr,
              weight: state.preview.fieldCounts.weight_kg,
            })}
            onConfirm={() => void confirm(state.preview)}
            onCancel={() => setState({ kind: "idle" })}
          />
        ) : null}
      </View>
    </Card>
  );
}
