import type { ReactNode } from "react";
import { Platform, Pressable, ScrollView, View, type KeyboardTypeOptions } from "react-native";
import {
  paceToPerKm,
  parseClock,
  parseDecimal,
  RACE_DISTANCES,
  toKm,
  type DistanceUnit,
  type RaceDistanceId,
} from "@wydolni/core/calculators";
import { formatDuration } from "@wydolni/core/time";
import type { HrZone } from "@wydolni/core/zones";
import { borderWidth, layout, radius, space } from "@wydolni/ui-tokens";
import { t } from "@wydolni/ui-tokens/i18n";
import { AppText } from "@/components/ui/AppText";
import { Field } from "@/components/ui/Field";
import { useAppTheme } from "@/theme";

// Wspólne elementy kalkulatorów w aplikacji. Ten sam podział co na web (apps/web/src/components/calc):
// tekst wpisany przez człowieka → helpery @wydolni/core → wynik. Bez własnych obliczeń.

type Option<T extends string> = { value: T; label: string };

/** Rząd „chipów” — wybór jednej opcji (radio). Przewija się poziomo, gdy opcji jest dużo. */
export function Chips<T extends string>({
  label,
  value,
  options,
  onChange,
  scroll,
}: {
  label: string;
  value: T;
  options: Option<T>[];
  onChange: (value: T) => void;
  scroll?: boolean;
}) {
  const { c } = useAppTheme();
  const chips = options.map((option) => {
    const selected = option.value === value;
    return (
      <Pressable
        key={option.value}
        accessibilityRole="radio"
        accessibilityState={{ selected }}
        onPress={() => onChange(option.value)}
        style={({ pressed }) => ({
          minHeight: layout.touch,
          paddingHorizontal: space.lg,
          justifyContent: "center",
          borderRadius: radius.control,
          borderWidth: borderWidth.hairline,
          borderColor: selected ? c.ink : c.line,
          backgroundColor: selected ? c.ink : pressed ? c.zebra : c.surface,
        })}
      >
        <AppText variant={selected ? "label" : "body"} style={selected ? { color: c.bg } : undefined}>
          {option.label}
        </AppText>
      </Pressable>
    );
  });
  return (
    <View style={{ gap: space.xs }} accessibilityRole="radiogroup" accessibilityLabel={label}>
      <AppText variant="caption">{label}</AppText>
      {scroll ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm }}>
          {chips}
        </ScrollView>
      ) : (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>{chips}</View>
      )}
    </View>
  );
}

export function UnitChips({ value, onChange }: { value: DistanceUnit; onChange: (unit: DistanceUnit) => void }) {
  return (
    <Chips
      label={t("calc.common.unit")}
      value={value}
      onChange={onChange}
      options={[
        { value: "km", label: t("calc.common.km") },
        { value: "mi", label: t("calc.common.mi") },
      ]}
    />
  );
}

// --- dystans ------------------------------------------------------------------

export type DistanceChoice = RaceDistanceId | "custom";
export type DistanceValue = { choice: DistanceChoice; custom: string };

/** Najczęstsze dystanse na początku rzędu (przewijanego w poziomie), reszta wg długości. */
const PICKER_ORDER: readonly RaceDistanceId[] = ["5k", "10k", "hm", "marathon", "1500m", "mile", "3k", "15k", "30k", "50k", "100k"];

export function distanceKm(value: DistanceValue, unit: DistanceUnit): number | null {
  if (value.choice !== "custom") return RACE_DISTANCES.find((d) => d.id === value.choice)!.km;
  const n = parseDecimal(value.custom);
  return n !== null && n > 0 ? toKm(n, unit) : null;
}

export function DistancePicker({
  value,
  onChange,
  unit,
  label = t("calc.common.distance"),
}: {
  value: DistanceValue;
  onChange: (value: DistanceValue) => void;
  unit: DistanceUnit;
  label?: string;
}) {
  const invalid = value.choice === "custom" && value.custom.trim() !== "" && distanceKm(value, unit) === null;
  return (
    <View style={{ gap: space.md }}>
      <Chips
        label={label}
        value={value.choice}
        onChange={(choice) => onChange({ ...value, choice })}
        scroll
        options={[
          ...PICKER_ORDER.map((id) => ({ value: id as DistanceChoice, label: t(`calc.distances.${id}`) })),
          { value: "custom" as const, label: t("calc.common.distanceOther") },
        ]}
      />
      {value.choice === "custom" ? (
        <Field
          label={unit === "mi" ? t("calc.common.customMi") : t("calc.common.customKm")}
          hint={t("calc.common.customHint")}
          error={invalid ? t("calc.common.errors.distance") : undefined}
          value={value.custom}
          onChangeText={(custom) => onChange({ ...value, custom })}
          keyboardType="decimal-pad"
          numeric
        />
      ) : null}
    </View>
  );
}

// --- czas i tempo --------------------------------------------------------------
//
// Klawiatura: dwukropek jest tylko na iOS (`numbers-and-punctuation`). Na Androidzie pokazujemy klawiaturę
// liczbową z separatorem (`decimal-pad`), a w polach czasu i tempa kropka/przecinek bez dwukropka znaczy to samo
// co dwukropek: „4.05” = „4,05” = „4:05”, „1.39.17” = „1:39:17”. Sama liczba nadal = minuty („45” = 45:00).
// Zapis dziesiętny minut („4,5”) w tych polach na telefonie jest więc błędem (komunikat podpowiada zapis).

/** Kropki i przecinki → dwukropki, gdy dwukropka nie ma ("4.05" → "4:05"). Z dwukropkiem tekst bez zmian ("4:30,5"). */
export function normalizeClock(text: string): string {
  return text.includes(":") ? text : text.replace(/[.,]/g, ":");
}

export const clockValue = (text: string) => parseClock(normalizeClock(text));

export function paceValue(text: string, unit: DistanceUnit): number | null {
  const s = clockValue(text);
  return s === null ? null : paceToPerKm(s, unit);
}

export function numberValue(text: string, min = 0, max = Number.POSITIVE_INFINITY): number | null {
  const n = parseDecimal(text);
  return n !== null && n > min && n <= max ? n : null;
}

/** iOS: cyfry + dwukropek; Android (i web): cyfry + separator dziesiętny, który dla czasu działa jak dwukropek. */
const CLOCK_KEYBOARD: KeyboardTypeOptions = Platform.OS === "ios" ? "numbers-and-punctuation" : "decimal-pad";

/** Pole czasu/tempa/liczby: błąd dopiero, gdy coś wpisano. */
export function CalcInput({
  label,
  hint,
  value,
  onChange,
  error,
  valid,
  keyboard = "clock",
}: {
  label: string;
  hint?: string;
  value: string;
  onChange: (text: string) => void;
  error: string;
  valid: boolean;
  /** clock: czas/tempo (patrz CLOCK_KEYBOARD), decimal: liczby z przecinkiem, number: liczby całkowite */
  keyboard?: "clock" | "decimal" | "number";
}) {
  return (
    <Field
      label={label}
      hint={hint}
      error={value.trim() !== "" && !valid ? error : undefined}
      value={value}
      onChangeText={onChange}
      keyboardType={keyboard === "clock" ? CLOCK_KEYBOARD : keyboard === "decimal" ? "decimal-pad" : "number-pad"}
      autoCorrect={false}
      autoCapitalize="none"
      numeric
    />
  );
}

/** Pole czasu (mm:ss, g:mm:ss albo z kropką zamiast dwukropka). */
export function TimeInput({
  label = t("calc.common.time"),
  hint = t("calc.mobile.timeHint"),
  value,
  onChange,
}: {
  label?: string;
  hint?: string;
  value: string;
  onChange: (text: string) => void;
}) {
  return <CalcInput label={label} hint={hint} value={value} onChange={onChange} error={t("calc.mobile.errors.time")} valid={clockValue(value) !== null} />;
}

/** Pole tempa w wybranej jednostce (m:ss albo m.ss). */
export function PaceInput({ value, onChange, unit }: { value: string; onChange: (text: string) => void; unit: DistanceUnit }) {
  return (
    <CalcInput
      label={unit === "mi" ? t("calc.common.paceMi") : t("calc.common.paceKm")}
      hint={t("calc.mobile.paceHint")}
      value={value}
      onChange={onChange}
      error={t("calc.mobile.errors.pace")}
      valid={paceValue(value, unit) !== null}
    />
  );
}

/** Dwa pola obok siebie (np. LT1/LT2, podbiegi/zbiegi). */
export function FieldPair({ children }: { children: [ReactNode, ReactNode] }) {
  return (
    <View style={{ flexDirection: "row", gap: space.md }}>
      <View style={{ flex: 1 }}>{children[0]}</View>
      <View style={{ flex: 1 }}>{children[1]}</View>
    </View>
  );
}

// --- formatowanie (jak apps/web/src/components/calc/format.ts) ----------------------

/** "do 143" / "od 196" / "163–173". */
export function formatHrRange(zone: Pick<HrZone, "min" | "max">): string {
  if (zone.min === null && zone.max !== null) return t("calc.calculators.hrZones.upTo", { max: zone.max });
  if (zone.max === null && zone.min !== null) return t("calc.calculators.hrZones.from", { min: zone.min });
  return t("calc.calculators.hrZones.between", { min: zone.min ?? "", max: zone.max ?? "" });
}

/** "+0:45" / "−1:10" — znak przed czasem. */
export function formatSignedDuration(seconds: number): string {
  const sign = seconds < 0 ? "−" : "+";
  return `${sign}${formatDuration(Math.abs(seconds))}`;
}

// --- wynik ---------------------------------------------------------------------

export function ResultHero({ label, value, unit, note }: { label: string; value: string; unit?: string; note?: string }) {
  return (
    <View style={{ gap: space.xs }}>
      <AppText variant="caption" tone="muted">
        {label}
      </AppText>
      <View style={{ flexDirection: "row", alignItems: "baseline", gap: space.xs }}>
        <AppText variant="numberLarge">{value}</AppText>
        {unit ? <AppText tone="muted">{unit}</AppText> : null}
      </View>
      {note ? (
        <AppText variant="caption" tone="muted">
          {note}
        </AppText>
      ) : null}
    </View>
  );
}

/** Wiersz „etykieta — wartość” albo wiersz tabeli (pierwsza kolumna tekst, reszta liczby). */
export function ResultRow({ cells, header, first }: { cells: ReactNode[]; header?: boolean; first?: boolean }) {
  const { c } = useAppTheme();
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: space.md,
        paddingVertical: space.sm,
        borderTopWidth: first ? 0 : borderWidth.hairline,
        borderTopColor: c.line,
      }}
    >
      {cells.map((cell, i) => (
        <View key={i} style={{ flex: i === 0 ? 1.4 : 1, alignItems: i === 0 ? "flex-start" : "flex-end" }}>
          {typeof cell === "string" ? (
            <AppText variant={header ? "caption" : i === 0 ? "body" : "number"} tone={header || i === 0 ? "muted" : "ink"}>
              {cell}
            </AppText>
          ) : (
            cell
          )}
        </View>
      ))}
    </View>
  );
}

export function ResultEmpty({ text }: { text: string }) {
  return (
    <AppText tone="muted" style={{ textAlign: "center", paddingVertical: space.lg }}>
      {text}
    </AppText>
  );
}

/** Komunikat pod wynikiem (np. ostrzeżenie o szacunku albo wyjaśnienie). */
export function ResultNote({ text, tone = "muted" }: { text: string; tone?: "muted" | "warn" }) {
  return <AppText tone={tone}>{text}</AppText>;
}
