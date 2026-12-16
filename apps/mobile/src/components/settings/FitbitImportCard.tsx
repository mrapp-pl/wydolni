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
/** Same limit as JSON files on the web; the phone never opens a Takeout ZIP. */
const MAX_BYTES = 20 * 1024 * 1024;

type State =
  | { kind: "idle" }
  | { kind: "reading" }
  | { kind: "preview"; preview: HealthImportPreview; names: string[]; unrecognized: string[]; notes: string[] }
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
      const files = await pickGarminTexts({ maxFileBytes: MAX_BYTES, maxTotalBytes: MAX_BYTES, refuseZip: true });
      if (!files) return setState({ kind: "idle" });
      const zips = files.filter((f) => f.skipped === "zip").map((f) => f.name);
      const big = files.filter((f) => f.skipped === "too_big").map((f) => f.name);
      const notes = [
        ...(zips.length > 0 ? [t(`${P}.phoneZip` as MessageKey, { names: zips.join(", ") })] : []),
        ...(big.length > 0 ? [t(`${P}.phoneTooBig` as MessageKey, { names: big.join(", ") })] : []),
      ];
      const readable = files.filter((f) => !f.failed);
      if (readable.length === 0 && notes.length > 0) return setState({ kind: "error", message: notes.join(" ") });
      const existing = await repo.range("0000-01-01", "9999-12-31");
      const { preview, unreadable, unrecognized } = previewFitbitTexts(readable, existing, unit);
      const failed = files.filter((f) => f.failed && !f.skipped).map((f) => f.name);
      setState({ kind: "preview", preview, names: [...unreadable, ...failed], unrecognized, notes });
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
        {state.kind === "preview" && state.notes.length > 0 ? <ErrorText>{state.notes.join(" ")}</ErrorText> : null}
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
