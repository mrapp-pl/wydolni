// Drobne elementy ekranów żywienia i butów na telefonie (wspólne komponenty UI zostają nietknięte).

import { Pressable, View } from "react-native";
import { borderWidth, layout, radius, space } from "@wydolni/ui-tokens";
import { AppText } from "@/components/ui/AppText";
import { useAppTheme } from "@/theme";

const formatters = new Map<number, Intl.NumberFormat>();

/** Liczba po polsku (przecinek dziesiętny). */
export function fmt(value: number, digits = 1): string {
  let f = formatters.get(digits);
  if (!f) {
    f = new Intl.NumberFormat("pl-PL", { maximumFractionDigits: digits });
    formatters.set(digits, f);
  }
  return f.format(value);
}

/** Pole liczbowe: "21,1" → 21.1; pusty → null; poza zakresem albo śmieci → NaN. */
export function readNumber(text: string, min: number, max: number): number | null {
  const s = text.trim().replace(/\s/g, "").replace(",", ".");
  if (s === "") return null;
  const n = /^\d+(\.\d+)?$/.test(s) ? Number(s) : Number.NaN;
  return n >= min && n <= max ? n : Number.NaN;
}

/** Data dnia "YYYY-MM-DD" → „pon., 2 listopada” (bez przesunięć strefy). */
export function dayLabel(day: string): string {
  const [y, m, d] = day.split("-").map(Number);
  try {
    return new Intl.DateTimeFormat("pl-PL", { weekday: "short", day: "numeric", month: "long", timeZone: "UTC" }).format(
      new Date(Date.UTC(y!, m! - 1, d!)),
    );
  } catch {
    return day;
  }
}

/** Short weekday only ("pon."), for dense strips. */
export function dayShort(day: string): string {
  const [y, m, d] = day.split("-").map(Number);
  try {
    return new Intl.DateTimeFormat("pl-PL", { weekday: "short", timeZone: "UTC" }).format(new Date(Date.UTC(y!, m! - 1, d!)));
  } catch {
    return day;
  }
}

type Option<T extends string> = { value: T; label: string };

/** Wybór jednej opcji (przyciski-chipsy, zawijane). */
export function Chips<T extends string>({ label, options, value, onChange }: { label: string; options: readonly Option<T>[]; value: T | null; onChange: (v: T) => void }) {
  const { c } = useAppTheme();
  return (
    <View style={{ gap: space.xs }} accessibilityRole="radiogroup" accessibilityLabel={label}>
      <AppText variant="caption">{label}</AppText>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
        {options.map((o) => {
          const selected = o.value === value;
          return (
            <Pressable
              key={o.value}
              accessibilityRole="radio"
              accessibilityState={{ checked: selected }}
              onPress={() => onChange(o.value)}
              style={{
                minHeight: layout.touch,
                paddingHorizontal: space.md,
                justifyContent: "center",
                borderRadius: radius.control,
                borderWidth: borderWidth.hairline,
                borderColor: selected ? c.ink : c.lineStrong,
                backgroundColor: selected ? c.ink : c.surface,
              }}
            >
              <AppText variant="label" style={selected ? { color: c.bg } : undefined}>
                {o.label}
              </AppText>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/** Pasek postępu (0…1). */
export function Bar({ value, tone = "accent" }: { value: number; tone?: "accent" | "ok" | "warn" | "bad" }) {
  const { c } = useAppTheme();
  return (
    <View style={{ height: 8, borderRadius: radius.pill, backgroundColor: c.lane, overflow: "hidden" }}>
      <View style={{ height: 8, width: `${Math.max(0, Math.min(1, value)) * 100}%`, borderRadius: radius.pill, backgroundColor: c[tone] }} />
    </View>
  );
}

/** Komunikat w ramce; znak przed tekstem, żeby kolor nigdy nie był jedynym sygnałem. */
export function Note({ text, tone = "info" }: { text: string; tone?: "info" | "ok" | "warn" | "bad" }) {
  const { c } = useAppTheme();
  // Informacja neutralna (nie zielona): zieleń marki to akcja albo „w porządku”.
  const bg = { info: c.zebra, ok: c.okSoft, warn: c.warnSoft, bad: c.badSoft }[tone];
  const mark = { info: "i", ok: "✓", warn: "!", bad: "!" }[tone];
  return (
    <View accessibilityRole={tone === "bad" ? "alert" : undefined} accessibilityLiveRegion={tone === "bad" ? "polite" : undefined} style={{ flexDirection: "row", gap: space.sm, backgroundColor: bg, borderRadius: radius.control, padding: space.md, borderWidth: borderWidth.hairline, borderColor: c.line }}>
      <AppText variant="label" tone={tone === "info" ? "muted" : tone} accessibilityElementsHidden importantForAccessibility="no">
        {mark}
      </AppText>
      <AppText style={{ flex: 1 }}>{text}</AppText>
    </View>
  );
}

/** Wiersz listy: lewa kolumna (tytuł + opis), prawa (wartość), opcjonalna akcja. */
export function Row({
  title,
  detail,
  value,
  onRemove,
  removeLabel,
  onEdit,
  editLabel,
}: {
  title: string;
  detail?: string;
  value?: string;
  onRemove?: () => void;
  removeLabel?: string;
  onEdit?: () => void;
  editLabel?: string;
}) {
  const { c } = useAppTheme();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm, paddingVertical: space.sm, borderTopWidth: borderWidth.hairline, borderTopColor: c.line }}>
      <View style={{ flex: 1 }}>
        <AppText>{title}</AppText>
        {detail ? (
          <AppText variant="caption" tone="muted">
            {detail}
          </AppText>
        ) : null}
      </View>
      {value ? (
        <AppText variant="number" numberOfLines={1}>
          {value}
        </AppText>
      ) : null}
      {onEdit ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={editLabel}
          onPress={onEdit}
          style={{ minWidth: layout.touch, minHeight: layout.touch, alignItems: "center", justifyContent: "center" }}
        >
          <AppText tone="muted">✎</AppText>
        </Pressable>
      ) : null}
      {onRemove ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={removeLabel}
          onPress={onRemove}
          style={{ minWidth: layout.touch, minHeight: layout.touch, alignItems: "center", justifyContent: "center" }}
        >
          <AppText tone="muted">✕</AppText>
        </Pressable>
      ) : null}
    </View>
  );
}
