import { useEffect, useRef, useState, type ComponentRef } from "react";
import { Pressable, TextInput, View } from "react-native";
import { parseDecimal, parseManualDuration, parseWholeNumber } from "@wydolni/core/activity-format";
import { todayLocal } from "@wydolni/core/calendar";
import { parseRaceDate } from "@wydolni/core/race-week";
import { warsawDateTimeToIso, warsawLocalDate, warsawLocalTime, type ActivitySport } from "@wydolni/core/activity-model";
import { getUnit } from "@wydolni/core/catalog";
import type { ActivitiesRepo } from "@wydolni/data/activities";
import { suggestShoeId } from "@wydolni/data/shoes";
import { borderWidth, layout, radius, space } from "@wydolni/ui-tokens";
import { t } from "@wydolni/ui-tokens/i18n";
import { AppText } from "@/components/ui/AppText";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { cancelWithGuard } from "@/components/ui/confirmDiscard";
import { Field } from "@/components/ui/Field";
import { DIGITS_WITH_PUNCTUATION } from "@/components/ui/keyboard";
import { useAppTheme } from "@/theme";
import { sportLabel } from "./format";
import { ShoePicker } from "./ShoePicker";
import { useJournalShoes } from "./useJournal";
import { focusFirstInvalid } from "@/lib/focus-first-invalid";

const SPORTS: ActivitySport[] = ["run", "trail_run", "treadmill", "walk", "hike", "ride", "swim", "strength", "other"];

type ErrorKey = "date" | "time" | "distance" | "duration" | "hr" | "rpe" | "unit";
type Errors = Partial<Record<ErrorKey, string>>;
/** Fields in the order they appear on screen (focus after a failed save goes to the first invalid one). */
const ERROR_ORDER: readonly ErrorKey[] = ["date", "time", "distance", "duration", "hr", "rpe", "unit"];

function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  const { c } = useAppTheme();
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      onPress={onPress}
      style={{
        minHeight: layout.touch,
        justifyContent: "center",
        paddingHorizontal: space.md,
        borderRadius: radius.control,
        borderWidth: borderWidth.hairline,
        borderColor: selected ? c.ink : c.line,
        backgroundColor: selected ? c.ink : c.surface,
      }}
    >
      <AppText variant={selected ? "label" : "body"} style={selected ? { color: c.bg } : undefined}>
        {label}
      </AppText>
    </Pressable>
  );
}

export function ManualForm({ repo, onSaved, onCancel }: { repo: ActivitiesRepo; onSaved: (id: string) => void; onCancel: () => void }) {
  const [values, setValues] = useState(() => {
    const now = new Date().toISOString();
    return {
      date: warsawLocalDate(now),
      time: warsawLocalTime(now),
      sport: "run" as ActivitySport,
      title: "",
      distance: "",
      duration: "",
      hr: "",
      rpe: "",
      unit: "",
      notes: "",
    };
  });
  const [initial] = useState(values);
  const cancel = () =>
    cancelWithGuard({ ...initial, shoe: "" }, { ...values, shoe: pickedShoe ? (pickedShoe.id ?? "none") : "" }, t("journal.manual.discardConfirm"), onCancel);
  const { shoes, history } = useJournalShoes(repo);
  // Para podpowiadana wg sportu i jednostki, dopóki biegacz sam jej nie wybierze.
  const [pickedShoe, setPickedShoe] = useState<{ id: string | null } | null>(null);
  const unitCode = values.unit.trim().toUpperCase();
  const shoeId = pickedShoe
    ? pickedShoe.id
    : shoes
      ? suggestShoeId(shoes, history, { sport: values.sport, catalog_unit_code: getUnit(unitCode) ? unitCode : null })
      : null;
  const [errors, setErrors] = useState<Errors>({});
  const [saving, setSaving] = useState(false);
  const set = (key: keyof typeof values) => (text: string) => setValues((v) => ({ ...v, [key]: text }));

  // Klawiatura: „Dalej” przenosi fokus do kolejnego pola, „Gotowe” w ostatnim zapisuje (jak przycisk).
  const dateRef = useRef<ComponentRef<typeof TextInput>>(null);
  const timeRef = useRef<ComponentRef<typeof TextInput>>(null);
  const titleRef = useRef<ComponentRef<typeof TextInput>>(null);
  const distanceRef = useRef<ComponentRef<typeof TextInput>>(null);
  const durationRef = useRef<ComponentRef<typeof TextInput>>(null);
  const hrRef = useRef<ComponentRef<typeof TextInput>>(null);
  const rpeRef = useRef<ComponentRef<typeof TextInput>>(null);
  const unitRef = useRef<ComponentRef<typeof TextInput>>(null);
  // #2244: after a failed save the first invalid field takes focus (scrolls into view; a screen reader reads its label
  // with the error). Done after the render that shows the errors, so the field is focused in its final state.
  const focusAfterErrors = useRef(false);
  useEffect(() => {
    if (!focusAfterErrors.current) return;
    focusAfterErrors.current = false;
    focusFirstInvalid(ERROR_ORDER, errors, { date: dateRef, time: timeRef, distance: distanceRef, duration: durationRef, hr: hrRef, rpe: rpeRef, unit: unitRef });
  }, [errors]);
  async function submit() {
    if (saving) return;
    const next: Errors = {};
    const localDate = parseRaceDate(values.date);
    const startedAt = localDate ? warsawDateTimeToIso(localDate, values.time || "12:00") : null;
    if (localDate === null) next.date = t("journal.manual.errors.date");
    else if (localDate > todayLocal()) next.date = t("journal.manual.errors.future");
    else if (!startedAt) next.time = t("journal.manual.errors.time");
    const km = values.distance.trim() ? parseDecimal(values.distance) : null;
    if (values.distance.trim() && (km === null || km <= 0 || km > 1000)) next.distance = t("journal.manual.errors.distance");
    const parsed = values.duration.trim() ? parseManualDuration(values.duration) : null;
    const seconds = parsed && "seconds" in parsed ? parsed.seconds : null;
    if (parsed && "error" in parsed) {
      next.duration = t(parsed.error === "tooLong" ? "journal.manual.errors.durationMax" : "journal.manual.errors.duration");
    }
    if (!values.distance.trim() && !values.duration.trim()) next.distance = t("journal.manual.errors.required");
    const hr = values.hr.trim() ? parseWholeNumber(values.hr) : undefined;
    if (hr !== undefined && (hr === null || hr < 30 || hr > 230)) next.hr = t("journal.manual.errors.hr");
    const rpe = values.rpe.trim() ? parseWholeNumber(values.rpe) : undefined;
    if (rpe !== undefined && (rpe === null || rpe < 1 || rpe > 10)) next.rpe = t("journal.manual.errors.rpe");
    const unit = values.unit.trim().toUpperCase();
    if (unit && !getUnit(unit)) next.unit = t("journal.manual.errors.unit");
    setErrors(next);
    if (Object.keys(next).length) focusAfterErrors.current = true;
    if (Object.keys(next).length || !startedAt) return;

    setSaving(true);
    const row = await repo.addManual({
      started_at: startedAt,
      local_date: localDate ?? values.date.trim(),
      sport: values.sport,
      title: values.title.trim() || null,
      distance_m: km === null ? null : Math.round(km * 10_000) / 10,
      duration_s: seconds === null ? null : Math.round(seconds),
      avg_hr: hr ?? null,
      rpe: rpe ?? null,
      notes: values.notes.trim() || null,
      catalog_unit_code: unit || null,
      shoe_id: shoeId,
    });
    setSaving(false);
    onSaved(row.id);
  }

  return (
    <Card>
      <AppText variant="title">{t("journal.manual.title")}</AppText>
      <Field label={t("journal.manual.date")} value={values.date} onChangeText={set("date")} error={errors.date} hint={t("journal.manual.dateHint")} numeric keyboardType={DIGITS_WITH_PUNCTUATION} autoCorrect={false} placeholder={t("journal.manual.datePlaceholder")} inputRef={dateRef} returnKeyType="next" submitBehavior="submit" onSubmitEditing={() => timeRef.current?.focus()} />
      <Field label={t("journal.manual.time")} value={values.time} onChangeText={set("time")} error={errors.time} numeric keyboardType={DIGITS_WITH_PUNCTUATION} autoCorrect={false} placeholder={t("journal.manual.timePlaceholder")} inputRef={timeRef} returnKeyType="next" submitBehavior="submit" onSubmitEditing={() => titleRef.current?.focus()} />
      <View style={{ gap: space.xs }}>
        <AppText variant="caption">{t("journal.manual.sport")}</AppText>
        <View accessibilityRole="radiogroup" accessibilityLabel={t("journal.manual.sport")} style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
          {SPORTS.map((s) => (
            <Chip key={s} label={sportLabel(s)} selected={values.sport === s} onPress={() => set("sport")(s)} />
          ))}
        </View>
      </View>
      <Field label={t("journal.manual.name")} placeholder={t("journal.manual.namePlaceholder")} value={values.title} onChangeText={set("title")} maxLength={120} inputRef={titleRef} returnKeyType="next" submitBehavior="submit" onSubmitEditing={() => distanceRef.current?.focus()} />
      <Field
        label={t("journal.manual.distance")}
        hint={t("journal.manual.distanceHint")}
        keyboardType="decimal-pad"
        value={values.distance}
        onChangeText={set("distance")}
        error={errors.distance}
        numeric
        inputRef={distanceRef}
        returnKeyType="next" submitBehavior="submit" onSubmitEditing={() => durationRef.current?.focus()}
      />
      <Field
        label={t("journal.manual.duration")}
        hint={t("journal.manual.durationHint")}
        keyboardType={DIGITS_WITH_PUNCTUATION}
        value={values.duration}
        onChangeText={set("duration")}
        error={errors.duration}
        numeric
        inputRef={durationRef}
        returnKeyType="next" submitBehavior="submit" onSubmitEditing={() => hrRef.current?.focus()}
      />
      <Field label={t("journal.manual.avgHr")} keyboardType="number-pad" value={values.hr} onChangeText={set("hr")} error={errors.hr} numeric inputRef={hrRef} returnKeyType="next" submitBehavior="submit" onSubmitEditing={() => rpeRef.current?.focus()} />
      <Field label={t("journal.manual.rpe")} keyboardType="number-pad" value={values.rpe} onChangeText={set("rpe")} error={errors.rpe} numeric inputRef={rpeRef} returnKeyType="next" submitBehavior="submit" onSubmitEditing={() => unitRef.current?.focus()} />
      <Field
        label={t("journal.manual.unitCode")}
        hint={t("journal.manual.unitCodeHint")}
        autoCapitalize="characters"
        value={values.unit}
        onChangeText={set("unit")}
        error={errors.unit}
        inputRef={unitRef}
        returnKeyType="done"
        onSubmitEditing={() => void submit()}
      />
      {shoes ? <ShoePicker shoes={shoes} value={shoeId} onChange={(id) => setPickedShoe({ id })} hint /> : null}
      <Field label={t("journal.manual.notes")} value={values.notes} onChangeText={set("notes")} multiline maxLength={2000} style={{ minHeight: 88, paddingTop: space.sm, textAlignVertical: "top" }} />
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.md }}>
        <Button label={t("journal.manual.save")} onPress={() => void submit()} disabled={saving} />
        <Button label={t("journal.manual.cancel")} variant="secondary" onPress={cancel} />
      </View>
    </Card>
  );
}
