import { useState } from "react";
import { useRouter } from "expo-router";
import { Pressable, View } from "react-native";
import { LEVELS, unitsFor, type Level, type UnitCategory } from "@wydolni/core/catalog";
import { borderWidth, layout, radius, space } from "@wydolni/ui-tokens";
import { t, tp } from "@wydolni/ui-tokens/i18n";
import { Chips } from "@/components/calc/parts";
import { AppText } from "@/components/ui/AppText";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Screen } from "@/components/ui/Screen";
import { useAppTheme } from "@/theme";
import { CATEGORY_ORDER, unitHref } from "./links";

type All = "all";

/** Lista jednostek z filtrami kategorii i poziomu (jak /katalog na WWW, bez filtra fazy). */
export function CatalogList() {
  const { c } = useAppTheme();
  const router = useRouter();
  const [category, setCategory] = useState<UnitCategory | All>("all");
  const [level, setLevel] = useState<Level | All>("all");
  const units = unitsFor({
    category: category === "all" ? undefined : category,
    level: level === "all" ? undefined : level,
  });
  const filtered = category !== "all" || level !== "all";
  const all = t("calc.catalog.all");

  return (
    <Screen>
      <AppText tone="muted">{t("calc.catalog.lead")}</AppText>
      <View style={{ gap: space.md }}>
        <Chips
          label={t("calc.catalog.category")}
          value={category}
          onChange={setCategory}
          scroll
          options={[{ value: "all" as const, label: all }, ...CATEGORY_ORDER.map((k) => ({ value: k, label: `${k} · ${t(`calc.catalog.categoryNames.${k}`)}` }))]}
        />
        <Chips
          label={t("calc.catalog.level")}
          value={level}
          onChange={setLevel}
          options={[{ value: "all" as const, label: all }, ...LEVELS.map((l) => ({ value: l, label: l }))]}
        />
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: space.md }}>
          <AppText tone="muted" accessibilityLiveRegion="polite">
            {tp("calc.catalog.count", units.length)}
          </AppText>
          {filtered ? (
            <Button
              label={t("calc.catalog.reset")}
              variant="ghost"
              onPress={() => {
                setCategory("all");
                setLevel("all");
              }}
            />
          ) : null}
        </View>
      </View>

      {units.length === 0 ? (
        <AppText tone="muted" style={{ textAlign: "center", paddingVertical: space.xl }}>
          {t("calc.catalog.empty")}
        </AppText>
      ) : (
        <View
          style={{
            backgroundColor: c.surface,
            borderColor: c.line,
            borderWidth: borderWidth.hairline,
            borderRadius: radius.card,
            overflow: "hidden",
          }}
        >
          {units.map((unit, index) => (
            <Pressable
              key={unit.code}
              onPress={() => router.push(unitHref(unit.code))}
              accessibilityRole="link"
              accessibilityLabel={`${unit.code} ${unit.name}`}
              style={({ pressed }) => ({
                minHeight: layout.touch + space.md,
                flexDirection: "row",
                alignItems: "center",
                gap: space.md,
                paddingHorizontal: space.lg,
                paddingVertical: space.md,
                backgroundColor: pressed ? c.zebra : "transparent",
                borderTopWidth: index === 0 ? 0 : borderWidth.hairline,
                borderTopColor: c.line,
              })}
            >
              <AppText variant="number" style={{ minWidth: 40, fontSize: 20, lineHeight: 26 }}>
                {unit.code}
              </AppText>
              <View style={{ flex: 1, gap: 2 }}>
                <AppText variant="label">{unit.name}</AppText>
                <AppText variant="caption" tone="muted">
                  {t(`calc.catalog.categoryNames.${unit.category}`)} · {unit.intensity} · {unit.phases.join(", ")} · {t("calc.catalog.levels")}{" "}
                  {unit.levels.join(", ")}
                </AppText>
              </View>
              <Icon name="chevronRight" size={18} color={c.muted} />
            </Pressable>
          ))}
        </View>
      )}
    </Screen>
  );
}
