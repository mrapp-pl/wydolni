// "Importuj historię (CSV)" on the phone (#2177): pick a Strong / Hevy export → preview → save as logged history.
// Parsing in @wydolni/core/strength-history-csv, saving through the strength repo; the file stays on the phone.
import { useState } from "react";
import { View } from "react-native";
import * as DocumentPicker from "expo-document-picker";
import { File } from "expo-file-system";
import { parseStrengthHistoryCsv, type WeightUnit } from "@wydolni/core/strength-history-csv";
import { space } from "@wydolni/ui-tokens";
import { t } from "@wydolni/ui-tokens/i18n";
import { Chips, Note } from "@/components/nutrition/parts";
import { dayLabel } from "@/components/plan/format";
import { AppText } from "@/components/ui/AppText";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Screen } from "@/components/ui/Screen";
import { strengthRepo } from "./data";

const MAX_BYTES = 10 * 1024 * 1024;
const FORMAT_NAME = { strong: "Strong", hevy: "Hevy" } as const;

async function readText(asset: DocumentPicker.DocumentPickerAsset): Promise<string> {
  if (asset.file) return asset.file.text();
  const file = new File(asset.uri);
  try {
    return await file.text();
  } finally {
    try {
      file.delete();
    } catch {
      // no cache copy to clean up
    }
  }
}

export function HistoryImportScreen() {
  const [text, setText] = useState<string | null>(null);
  const [unit, setUnit] = useState<WeightUnit>("kg");
  const [state, setState] = useState<"idle" | "reading" | "toobig" | "saving" | "saveerror">("idle");
  const [saved, setSaved] = useState<{ added: number; skipped: number } | null>(null);
  const result = text === null ? null : parseStrengthHistoryCsv(text, { unit });
  const v = result?.ok ? result.value : null;
  const exercises = v ? [...new Map(v.sessions.flatMap((s) => s.exercises).map((e) => [e.name, e])).values()] : [];

  async function pick() {
    setSaved(null);
    const res = await DocumentPicker.getDocumentAsync({ type: ["text/csv", "text/comma-separated-values", "text/plain", "*/*"], copyToCacheDirectory: true });
    const asset = res.canceled ? null : res.assets[0];
    if (!asset) return;
    if ((asset.size ?? 0) > MAX_BYTES) {
      setState("toobig");
      return;
    }
    setState("reading");
    setText(await readText(asset));
    setState("idle");
  }

  async function save() {
    if (!v) return;
    setState("saving");
    try {
      setSaved(await strengthRepo.importHistory(t("strength.history.programTitle"), v.sessions));
      setText(null);
      setState("idle");
    } catch {
      setState("saveerror");
    }
  }

  return (
    <Screen>
      <Card>
        <View style={{ gap: space.md }}>
          <AppText tone="muted">{t("strength.history.lead")}</AppText>
          <Chips
            label={t("strength.history.unit")}
            options={[{ value: "kg", label: t("strength.history.kg") }, { value: "lbs", label: t("strength.history.lbs") }]}
            value={unit}
            onChange={setUnit}
          />
          <AppText variant="caption" tone="muted">{t("strength.history.unitHint")}</AppText>
          <Button label={t("strength.history.pick")} variant="secondary" onPress={() => void pick()} disabled={state === "reading" || state === "saving"} />
          {state === "reading" ? <AppText tone="muted">{t("strength.history.reading")}</AppText> : null}
          {state === "toobig" ? <Note text={t("strength.history.tooBig")} tone="bad" /> : null}
          {result && !result.ok ? <Note text={t(result.error === "format" ? "strength.history.errorFormat" : "strength.history.errorEmpty")} tone="bad" /> : null}
          {v ? (
            <View style={{ gap: space.xs }}>
              <AppText>{t("strength.history.summary", { format: FORMAT_NAME[v.format], sessions: v.sessions.length, sets: v.sets, from: dayLabel(v.sessions[0]!.date), to: dayLabel(v.sessions[v.sessions.length - 1]!.date) })}</AppText>
              <AppText variant="caption" tone="muted">{t("strength.history.skipped", { skipped: v.skipped, duplicates: v.duplicates })}</AppText>
              <AppText>{t("strength.history.matched", { matched: exercises.filter((e) => e.catalogKey !== null).length, total: exercises.length })}</AppText>
              {v.unknownExercises.length > 0 ? <AppText variant="caption" tone="muted">{t("strength.history.unknown", { names: v.unknownExercises.join(", ") })}</AppText> : null}
              <Button label={state === "saving" ? t("strength.history.saving") : t("strength.history.save")} onPress={() => void save()} disabled={state === "saving"} />
            </View>
          ) : null}
          {saved ? <AppText tone="ok" accessibilityLiveRegion="polite">{t("strength.history.saved", saved)}</AppText> : null}
          {state === "saveerror" ? <Note text={t("strength.history.saveError")} tone="bad" /> : null}
          <AppText variant="caption" tone="muted">{t("strength.history.note")}</AppText>
        </View>
      </Card>
    </Screen>
  );
}
