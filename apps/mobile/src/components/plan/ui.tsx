import type { ReactNode } from "react";
import { Pressable, View } from "react-native";
import { layout, radius, space } from "@wydolni/ui-tokens";
import { AppText } from "@/components/ui/AppText";
import { useAppTheme } from "@/theme";

type Tone = "neutral" | "accent" | "ok" | "warn" | "bad";

export function Badge({ tone = "neutral", children }: { tone?: Tone; children: ReactNode }) {
  const { c } = useAppTheme();
  const bg = { neutral: c.lane, accent: c.accentSoft, ok: c.okSoft, warn: c.warnSoft, bad: c.badSoft }[tone];
  const fg = ({ neutral: "ink", accent: "accent", ok: "ok", warn: "warn", bad: "bad" } as const)[tone];
  return (
    <View style={{ backgroundColor: bg, borderRadius: radius.pill, paddingHorizontal: space.sm, paddingVertical: 2, alignSelf: "flex-start" }}>
      <AppText variant="caption" tone={fg}>
        {children}
      </AppText>
    </View>
  );
}

/** Wybór jednej z kilku opcji (radio) jako przyciski. */
export function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: readonly { value: T; label: string }[];
  onChange: (value: T) => void;
}) {
  const { c } = useAppTheme();
  return (
    <View style={{ gap: space.xs }}>
      <AppText variant="caption">{label}</AppText>
      <View accessibilityRole="radiogroup" accessibilityLabel={label} style={{ flexDirection: "row", flexWrap: "wrap", gap: space.xs, backgroundColor: c.lane, borderRadius: radius.control, padding: space.xs }}>
        {options.map((o) => {
          const active = o.value === value;
          return (
            <Pressable
              key={o.value}
              accessibilityRole="radio"
              accessibilityState={{ checked: active }}
              onPress={() => onChange(o.value)}
              style={{
                minHeight: layout.touch,
                paddingHorizontal: space.md,
                justifyContent: "center",
                borderRadius: radius.control,
                backgroundColor: active ? c.surface : "transparent",
              }}
            >
              <AppText variant="label" tone={active ? "ink" : "muted"}>
                {o.label}
              </AppText>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ minWidth: "45%", gap: 2 }}>
      <AppText variant="caption" tone="muted">
        {label}
      </AppText>
      <AppText variant="number" style={{ fontSize: 22, lineHeight: 28 }}>
        {value}
      </AppText>
    </View>
  );
}

export function Row({ children, wrap = true }: { children: ReactNode; wrap?: boolean }) {
  return <View style={{ flexDirection: "row", flexWrap: wrap ? "wrap" : "nowrap", alignItems: "center", gap: space.sm }}>{children}</View>;
}

export function Notice({ children }: { children: ReactNode }) {
  const { c } = useAppTheme();
  return (
    <View style={{ backgroundColor: c.warnSoft, borderLeftWidth: 4, borderLeftColor: c.warn, borderRadius: radius.control, padding: space.md, gap: space.xs }}>
      {children}
    </View>
  );
}
