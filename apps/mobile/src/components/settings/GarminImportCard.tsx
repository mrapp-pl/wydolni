import { useState } from "react";
import { View } from "react-native";
import { previewGarminTexts, wellnessValuesFromRow, type HealthImportPreview, type PreviewField } from "@wydolni/core/health-import-preview";
import { createWellnessRepo } from "@wydolni/data/wellness";
import { space } from "@wydolni/ui-tokens";
import { t, tp, type MessageKey, type PluralKey } from "@wydolni/ui-tokens/i18n";
import { store } from "@/lib/data";
import { AppText } from "@/components/ui/AppText";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ErrorText } from "@/components/ui/ErrorText";
import { Notice } from "@/components/ui/Notice";
import { pickGarminTexts } from "./garminFiles";

const P = "settings.connections.garminImport";
const MAX_LISTED_DAYS = 5;
const repo = createWellnessRepo(store);

type State =
  | { kind: "idle" }
  | { kind: "reading" }
  | { kind: "preview"; preview: HealthImportPreview; names: string[]; unrecognized: string[] }
  | { kind: "saving" }
  | { kind: "saved"; days: number }
  | { kind: "error"; message: string };

const fieldName = (f: PreviewField) => t(`${P}.field.${f}` as MessageKey);

/** Podgląd i potwierdzenie importu plików wellness z Garmin. Pliki czytane w telefonie; przed „Zapisz” nic nie trafia do bazy. */
export function GarminImportCard({ onSaved }: { onSaved?: () => void } = {}) {
  const [state, setState] = useState<State>({ kind: "idle" });

  async function pick() {
    setState({ kind: "reading" });
    try {
      const files = await pickGarminTexts();
      if (!files) return setState({ kind: "idle" });
      const existing = await repo.range("0000-01-01", "9999-12-31");
      const { preview, unreadable, unrecognized } = previewGarminTexts(
        files.filter((f) => !f.failed),
        existing,
      );
      const names = [...unreadable, ...files.filter((f) => f.failed).map((f) => f.name)];
      setState({ kind: "preview", preview, names, unrecognized });
    } catch {
      setState({ kind: "error", message: t(`${P}.saveError` as MessageKey) });
    }
  }

  async function confirm(preview: HealthImportPreview) {
    setState({ kind: "saving" });
    try {
      for (const row of preview.rows) await repo.saveDay(row.day, wellnessValuesFromRow(row), "garmin");
      setState({ kind: "saved", days: preview.days });
      onSaved?.();
    } catch {
      setState({ kind: "error", message: t(`${P}.saveError` as MessageKey) });
    }
  }

  const busy = state.kind === "reading" || state.kind === "saving";
  return (
    <Card>
      <AppText variant="title">{t(`${P}.title` as MessageKey)}</AppText>
      <AppText tone="muted">{t(`${P}.leadPhone` as MessageKey)}</AppText>
      <Button variant="secondary" label={t(`${P}.choose` as MessageKey)} onPress={() => void pick()} disabled={busy} />
      <View accessibilityLiveRegion="polite" style={{ gap: space.md }}>
        {state.kind === "reading" || state.kind === "saving" ? <AppText tone="muted">{t(`${P}.saving` as MessageKey)}</AppText> : null}
        {state.kind === "error" ? <ErrorText>{state.message}</ErrorText> : null}
        {state.kind === "saved" ? <AppText tone="ok" accessibilityLiveRegion="polite">{t(`${P}.saved` as MessageKey, { days: state.days })}</AppText> : null}
        {state.kind === "preview" ? (
          <Preview preview={state.preview} names={state.names} unrecognized={state.unrecognized} onConfirm={() => void confirm(state.preview)} onCancel={() => setState({ kind: "idle" })} />
        ) : null}
      </View>
    </Card>
  );
}

/** Preview-and-confirm block shared by the Garmin and Fitbit cards; `fieldsLine` overrides the Garmin field counts. */
export function Preview({
  preview, names, unrecognized, fieldsLine, onConfirm, onCancel,
}: { preview: HealthImportPreview; names: string[]; unrecognized: string[]; fieldsLine?: string; onConfirm: () => void; onCancel: () => void }) {
  const skippedLines = Object.entries(preview.skipped).map(([reason, count]) => `${t(`${P}.reason.${reason}` as MessageKey)}: ${count}`);
  const implausibleLines = (Object.entries(preview.implausible) as [PreviewField, number][]).map(([f, count]) => t(`${P}.implausible` as MessageKey, { field: fieldName(f), count }));
  const listed = preview.overwrites.slice(0, MAX_LISTED_DAYS).map((o) => `${o.day} (${o.fields.map(fieldName).join(", ")})`);
  return (
    <View style={{ gap: space.md }}>
      <AppText variant="label">{t(`${P}.previewTitle` as MessageKey)}</AppText>
      {preview.days === 0 ? (
        <Notice>
          <AppText>{t(`${P}.noData` as MessageKey)}</AppText>
        </Notice>
      ) : (
        <>
          <AppText>{t(`${P}.summary` as MessageKey, { days: preview.days, from: preview.from ?? "", to: preview.to ?? "", newDays: preview.newDays })}</AppText>
          <AppText tone="muted">{fieldsLine ?? t(`${P}.fields` as MessageKey, { sleep: preview.fieldCounts.sleep_minutes, rhr: preview.fieldCounts.resting_hr, hrv: preview.fieldCounts.hrv_ms })}</AppText>
        </>
      )}
      {preview.overwrites.length > 0 ? (
        <Notice>
          <AppText>
            {tp(`${P}.overwrites` as PluralKey, preview.overwrites.length, { list: listed.join("; ") })}
            {preview.overwrites.length > MAX_LISTED_DAYS ? t(`${P}.overwritesMore` as MessageKey) : ""}
          </AppText>
        </Notice>
      ) : null}
      {preview.skippedTotal > 0 ? (
        <View>
          <AppText tone="muted">{t(`${P}.skippedTitle` as MessageKey, { count: preview.skippedTotal })}</AppText>
          {[...skippedLines, ...implausibleLines].map((line) => (
            <AppText key={line} tone="muted">{`• ${line}`}</AppText>
          ))}
        </View>
      ) : null}
      {names.length > 0 ? <ErrorText>{t(`${P}.unreadable` as MessageKey, { names: names.join(", ") })}</ErrorText> : null}
      {unrecognized.length > 0 ? <AppText tone="muted">{t(`${P}.unrecognized` as MessageKey, { names: unrecognized.join(", ") })}</AppText> : null}
      {preview.days > 0 ? <Button label={t(`${P}.confirm` as MessageKey, { days: preview.days })} onPress={onConfirm} /> : null}
      <Button variant="ghost" label={t(`${P}.cancel` as MessageKey)} onPress={onCancel} />
    </View>
  );
}
