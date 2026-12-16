import { useMemo, useState } from "react";
import { View } from "react-native";
import { type HealthImportPreview, type PreviewField, wellnessValuesFromRow } from "@wydolni/core/health-import-preview";
import { previewWellnessCsv, type WellnessCsvLayout, type WellnessCsvRowError } from "@wydolni/core/wellness-csv";
import type { WellnessRow } from "@wydolni/core/wellness";
import { createWellnessRepo } from "@wydolni/data/wellness";
import { space } from "@wydolni/ui-tokens";
import { t, tp, type MessageKey, type PluralKey } from "@wydolni/ui-tokens/i18n";
import { store } from "@/lib/data";
import { AppText } from "@/components/ui/AppText";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ErrorText } from "@/components/ui/ErrorText";
import { Notice } from "@/components/ui/Notice";
import { Segmented } from "@/components/ui/Segmented";
import { pickTextFile } from "./garminFiles";

const P = "settings.connections.wellnessCsvImport";
const G = "settings.connections.garminImport";
const MAX_BYTES = 2 * 1024 * 1024;
const LISTED_ERRORS = 10;
const LISTED_DAYS = 5;

type State =
  | { kind: "idle" }
  | { kind: "reading" }
  | {
      kind: "preview";
      preview: HealthImportPreview;
      errors: WellnessCsvRowError[];
      layout: WellnessCsvLayout;
      ignoredColumns: string[];
      needsWeightUnit: boolean;
      unit: "kg" | "lb";
      text: string;
      existing: WellnessRow[];
    }
  | { kind: "saving" }
  | { kind: "saved"; days: number }
  | { kind: "error"; message: string };

const fieldName = (f: PreviewField) => t(`${G}.field.${f}` as MessageKey);

/** Preview-and-confirm import of a body-data CSV (weight, sleep, resting HR, HRV by day). Read on the phone; nothing is written before the confirm tap. */
export function WellnessCsvImportCard({ onSaved }: { onSaved?: () => void } = {}) {
  const repo = useMemo(() => createWellnessRepo(store), []);
  const [state, setState] = useState<State>({ kind: "idle" });

  async function pick() {
    setState({ kind: "reading" });
    try {
      const file = await pickTextFile();
      if (!file) return setState({ kind: "idle" });
      if (file.size !== null && file.size > MAX_BYTES) return setState({ kind: "error", message: t(`${P}.tooBig` as MessageKey) });
      const existing = await repo.range("0000-01-01", "9999-12-31");
      show(file.text, existing, "kg");
    } catch {
      setState({ kind: "error", message: t(`${P}.unreadable` as MessageKey) });
    }
  }

  /** Preview for the file; `unit` matters only when the file does not say (Fitbit). */
  function show(text: string, existing: WellnessRow[], unit: "kg" | "lb") {
    const result = previewWellnessCsv(text, existing, { weightUnit: unit });
    if (result.fileError) return setState({ kind: "error", message: t(`${P}.fileError.${result.fileError}` as MessageKey) });
    setState({
      kind: "preview",
      preview: result.preview,
      errors: result.errors,
      layout: result.layout,
      ignoredColumns: result.ignoredColumns,
      needsWeightUnit: result.needsWeightUnit,
      unit,
      text,
      existing,
    });
  }

  async function confirm(preview: HealthImportPreview) {
    setState({ kind: "saving" });
    try {
      // 'health' is the existing data_source value for user-supplied health files (same as the web card).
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
      <Button variant="secondary" label={t(`${P}.choose` as MessageKey)} onPress={() => void pick()} disabled={busy} />
      <View accessibilityLiveRegion="polite" style={{ gap: space.md }}>
        {busy ? <AppText tone="muted">{t(`${G}.saving` as MessageKey)}</AppText> : null}
        {state.kind === "error" ? <ErrorText>{state.message}</ErrorText> : null}
        {state.kind === "saved" ? <AppText tone="ok" accessibilityLiveRegion="polite">{t(`${G}.saved` as MessageKey, { days: state.days })}</AppText> : null}
        {state.kind === "preview" && state.needsWeightUnit ? (
          <View style={{ gap: space.xs }}>
            <Segmented
              label={t(`${P}.weightUnit` as MessageKey)}
              value={state.unit}
              options={[
                { value: "kg", label: t(`${P}.weightUnitKg` as MessageKey) },
                { value: "lb", label: t(`${P}.weightUnitLb` as MessageKey) },
              ]}
              onChange={(unit) => show(state.text, state.existing, unit)}
            />
            <AppText variant="caption" tone="muted">{t(`${P}.weightUnitHint` as MessageKey)}</AppText>
          </View>
        ) : null}
        {state.kind === "preview" ? (
          <Preview preview={state.preview} errors={state.errors} note={sourceNote(state.layout, state.ignoredColumns)} onConfirm={() => void confirm(state.preview)} onCancel={() => setState({ kind: "idle" })} />
        ) : null}
      </View>
    </Card>
  );
}

/** "Rozpoznany plik: Oura. Pominięte kolumny …" — empty for a plain file with only known columns. */
function sourceNote(layout: WellnessCsvLayout, ignored: readonly string[]): string {
  return [
    layout !== "generic" ? t(`${P}.recognized` as MessageKey, { source: t(`${P}.layout.${layout}` as MessageKey) }) : "",
    ignored.length > 0 ? t(`${P}.ignoredColumns` as MessageKey, { names: ignored.join(", ") }) : "",
  ]
    .filter((x) => x !== "")
    .join(" ");
}

function Preview({ preview, errors, note, onConfirm, onCancel }: { preview: HealthImportPreview; errors: WellnessCsvRowError[]; note: string; onConfirm: () => void; onCancel: () => void }) {
  const listed = preview.overwrites.slice(0, LISTED_DAYS).map((o) => `${o.day} (${o.fields.map(fieldName).join(", ")})`);
  return (
    <View style={{ gap: space.md }}>
      <AppText variant="label">{t(`${G}.previewTitle` as MessageKey)}</AppText>
      {note !== "" ? <AppText tone="muted">{note}</AppText> : null}
      {preview.days === 0 ? (
        <Notice>
          <AppText>{t(`${G}.noData` as MessageKey)}</AppText>
        </Notice>
      ) : (
        <>
          <AppText>{t(`${G}.summary` as MessageKey, { days: preview.days, from: preview.from ?? "", to: preview.to ?? "", newDays: preview.newDays })}</AppText>
          <AppText tone="muted">
            {t(`${P}.fields` as MessageKey, {
              weight: preview.fieldCounts.weight_kg,
              sleep: preview.fieldCounts.sleep_minutes,
              rhr: preview.fieldCounts.resting_hr,
              hrv: preview.fieldCounts.hrv_ms,
            })}
          </AppText>
        </>
      )}
      {preview.overwrites.length > 0 ? (
        <Notice>
          <AppText>
            {tp(`${G}.overwrites` as PluralKey, preview.overwrites.length, { list: listed.join("; ") })}
            {preview.overwrites.length > LISTED_DAYS ? t(`${G}.overwritesMore` as MessageKey) : ""}
          </AppText>
        </Notice>
      ) : null}
      {errors.length > 0 ? (
        <View>
          <AppText tone="muted">{t(`${P}.rowsTitle` as MessageKey, { count: errors.length })}</AppText>
          {errors.slice(0, LISTED_ERRORS).map((e) => (
            <AppText key={`${e.line}-${e.column ?? e.reason}`} tone="muted">{`• ${t(`${P}.rowLine` as MessageKey, { line: e.line, reason: t(`${P}.rowReason.${e.reason}` as MessageKey) })}`}</AppText>
          ))}
        </View>
      ) : null}
      {preview.days > 0 ? <Button label={t(`${G}.confirm` as MessageKey, { days: preview.days })} onPress={onConfirm} /> : null}
      <Button variant="ghost" label={t(`${G}.cancel` as MessageKey)} onPress={onCancel} />
    </View>
  );
}
