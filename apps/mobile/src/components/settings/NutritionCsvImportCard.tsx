import { useMemo, useState } from "react";
import { View } from "react-native";
import { dedupeNutritionCsvEntries, mapNutritionCsv, NUTRITION_CSV_MAX_BYTES, saveNutritionCsvEntries, type NutritionCsvResult } from "@wydolni/core/nutrition-csv";
import type { FoodLogEntry } from "@wydolni/core/food-log";
import { createNutritionRepo, MEAL_TYPES } from "@wydolni/data/nutrition";
import { space } from "@wydolni/ui-tokens";
import { t, tp, type MessageKey, type PluralKey } from "@wydolni/ui-tokens/i18n";
import { store } from "@/lib/data";
import { AppText } from "@/components/ui/AppText";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ErrorText } from "@/components/ui/ErrorText";
import { Notice } from "@/components/ui/Notice";
import { pickTextFile } from "./garminFiles";

const P = "nutrition.csvImport";
const LISTED_ROWS = 5;
const LISTED_ERRORS = 10;

type State =
  | { kind: "idle" }
  | { kind: "reading" }
  | { kind: "preview"; result: NutritionCsvResult; fresh: FoodLogEntry[]; duplicates: number }
  | { kind: "saving" }
  | { kind: "saved"; count: number }
  | { kind: "error"; message: string };

/** Podgląd i potwierdzenie importu dziennika jedzenia z CSV. Plik czytany w telefonie; przed „Dodaj” nic nie trafia do bazy. */
export function NutritionCsvImportCard({ onSaved }: { onSaved?: () => void } = {}) {
  const repo = useMemo(() => createNutritionRepo(store), []);
  const [state, setState] = useState<State>({ kind: "idle" });

  async function pick() {
    setState({ kind: "reading" });
    try {
      const file = await pickTextFile();
      if (!file) return setState({ kind: "idle" });
      if (file.size !== null && file.size > NUTRITION_CSV_MAX_BYTES) return setState({ kind: "error", message: t(`${P}.tooBig` as MessageKey) });
      const result = mapNutritionCsv(file.text);
      if (result.fileError) return setState({ kind: "error", message: t(`${P}.fileError.${result.fileError}` as MessageKey) });
      const existing = await repo.meals.list();
      const { fresh, duplicates } = dedupeNutritionCsvEntries(result.entries, existing.map((m) => ({ day: m.day, name: m.name, kcal: m.kcal })));
      setState({ kind: "preview", result, fresh, duplicates });
    } catch {
      setState({ kind: "error", message: t(`${P}.unreadable` as MessageKey) });
    }
  }

  async function confirm(fresh: FoodLogEntry[]) {
    setState({ kind: "saving" });
    const outcome = await saveNutritionCsvEntries(fresh, (e) =>
      repo.addMeal({
        day: e.day,
        meal_type: MEAL_TYPES.find((m) => m === e.mealType) ?? "snack",
        name: e.name,
        grams: e.grams,
        kcal: e.kcal,
        protein_g: e.proteinG ?? null,
        carbs_g: e.carbsG ?? null,
        fat_g: e.fatG ?? null,
        eaten_at: e.eatenAt ?? null,
        note: t(`${P}.note` as MessageKey),
      }),
    );
    if (outcome.saved > 0) onSaved?.();
    if (!outcome.failed) return setState({ kind: "saved", count: outcome.saved });
    setState({
      kind: "error",
      message: outcome.saved > 0 ? t(`${P}.partialError` as MessageKey, { saved: outcome.saved, total: outcome.total }) : t(`${P}.saveError` as MessageKey),
    });
  }

  const busy = state.kind === "reading" || state.kind === "saving";
  return (
    <Card>
      <AppText variant="title">{t(`${P}.title` as MessageKey)}</AppText>
      <AppText tone="muted">{t(`${P}.lead` as MessageKey)}</AppText>
      <Button variant="secondary" label={t(`${P}.choose` as MessageKey)} onPress={() => void pick()} disabled={busy} />
      <View accessibilityLiveRegion="polite" style={{ gap: space.md }}>
        {busy ? <AppText tone="muted">{t(`${P}.saving` as MessageKey)}</AppText> : null}
        {state.kind === "error" ? <ErrorText>{state.message}</ErrorText> : null}
        {state.kind === "saved" ? <AppText tone="ok" accessibilityLiveRegion="polite">{tp(`${P}.saved` as PluralKey, state.count)}</AppText> : null}
        {state.kind === "preview" ? <Preview state={state} onConfirm={() => void confirm(state.fresh)} onCancel={() => setState({ kind: "idle" })} /> : null}
      </View>
    </Card>
  );
}

function Preview({ state, onConfirm, onCancel }: { state: Extract<State, { kind: "preview" }>; onConfirm: () => void; onCancel: () => void }) {
  const { result, fresh, duplicates } = state;
  const days = new Set(fresh.map((e) => e.day)).size;
  return (
    <View style={{ gap: space.md }}>
      <AppText variant="label">{t(`${P}.previewTitle` as MessageKey)}</AppText>
      {fresh.length === 0 ? (
        <Notice>
          <AppText>{t(`${P}.nothingNew` as MessageKey)}</AppText>
        </Notice>
      ) : (
        <>
          <AppText>{t(`${P}.summary` as MessageKey, { days, meals: fresh.length })}</AppText>
          {result.timeColumn ? <AppText tone="muted">{t(`${P}.timeColumn` as MessageKey, { count: fresh.filter((e) => e.eatenAt).length })}</AppText> : null}
          <AppText variant="label">{t(`${P}.firstRows` as MessageKey)}</AppText>
          {fresh.slice(0, LISTED_ROWS).map((e, i) => (
            <AppText key={`${e.day}-${e.name}-${i}`} tone="muted">{`• ${t(`${P}.rowLine` as MessageKey, { day: e.day, name: e.name, kcal: e.kcal })}`}</AppText>
          ))}
        </>
      )}
      {duplicates > 0 ? <AppText tone="muted">{tp(`${P}.duplicates` as PluralKey, duplicates)}</AppText> : null}
      {result.errors.length > 0 ? (
        <View>
          <AppText tone="muted">{t(`${P}.skippedTitle` as MessageKey, { count: result.errors.length })}</AppText>
          {result.errors.slice(0, LISTED_ERRORS).map((e) => (
            <AppText key={`${e.line}-${e.reason}`} tone="muted">{`• ${t(`${P}.skippedLine` as MessageKey, { line: e.line, reason: t(`${P}.reason.${e.reason}` as MessageKey) })}`}</AppText>
          ))}
        </View>
      ) : null}
      {fresh.length > 0 ? <Button label={tp(`${P}.confirm` as PluralKey, fresh.length)} onPress={onConfirm} /> : null}
      <Button variant="ghost" label={t(`${P}.cancel` as MessageKey)} onPress={onCancel} />
    </View>
  );
}
