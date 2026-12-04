import { useCallback, useState } from "react";
import { Link, useFocusEffect } from "expo-router";
import { Pressable, ScrollView, View } from "react-native";
import { calcExample } from "@wydolni/core/calc-examples";
import { filterBySearch } from "@wydolni/core/list-filter";
import { borderWidth, layout, radius, space } from "@wydolni/ui-tokens";
import { t } from "@wydolni/ui-tokens/i18n";
import { readFavourites, readRecent } from "@/components/calc/recent";
import {
  MOBILE_CALCULATORS,
  MOBILE_CALC_GOAL,
  MOBILE_CALC_GOALS,
  MOBILE_FEATURED,
  type MobileCalcGoal,
  type MobileCalcId,
} from "@/components/calc/registry";
import { AppText } from "@/components/ui/AppText";
import { BigNumber } from "@/components/ui/BigNumber";
import { EmptyState } from "@/components/ui/EmptyState";
import { Field } from "@/components/ui/Field";
import { Icon } from "@/components/ui/Icon";
import { Screen } from "@/components/ui/Screen";
import { useAppTheme } from "@/theme";

const open = (id: MobileCalcId) => ({ pathname: "/wiecej/kalkulator/[id]" as const, params: { id } });

/** Kalkulatory: wyszukiwarka, ostatnio używane, cztery polecane z przykładowym wynikiem, reszta według celu (zwinięta). */
export default function CalculatorsScreen() {
  const { c } = useAppTheme();
  const [query, setQuery] = useState("");
  const [recent, setRecent] = useState<MobileCalcId[]>([]);
  const [favourites, setFavourites] = useState<MobileCalcId[]>([]);
  const [expanded, setExpanded] = useState<MobileCalcGoal | null>(null);
  useFocusEffect(
    useCallback(() => {
      void readRecent().then(setRecent);
      void readFavourites().then(setFavourites);
    }, []),
  );
  const searching = query.trim() !== "";
  const visible = filterBySearch(
    MOBILE_CALCULATORS.map((calc) => ({
      ...calc,
      name: t(`calc.calculators.${calc.id}.name`),
      description: t(`calc.calculators.${calc.id}.description`),
    })),
    query,
  );
  const rowStyle = (pressed: boolean, first: boolean) => ({
    minHeight: layout.touch + space.xl,
    flexDirection: "row" as const,
    alignItems: "center" as const,
    gap: space.md,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
    backgroundColor: pressed ? c.zebra : "transparent",
    borderTopWidth: first ? 0 : borderWidth.hairline,
    borderTopColor: c.line,
  });
  const panel = {
    backgroundColor: c.surface,
    borderColor: c.line,
    borderWidth: borderWidth.hairline,
    borderRadius: radius.card,
    overflow: "hidden" as const,
  };
  const toolRow = (id: MobileCalcId, index: number) => (
    <Link key={id} href={open(id)} asChild>
      <Pressable accessibilityRole="link" style={({ pressed }) => rowStyle(pressed, index === 0)}>
        <View style={{ flex: 1, gap: space.xs }}>
          <AppText variant="label">{t(`calc.calculators.${id}.name`)}</AppText>
          <AppText variant="caption" tone="muted" numberOfLines={2}>
            {t(`calc.calculators.${id}.description`)}
          </AppText>
        </View>
        <Icon name="chevronRight" size={18} color={c.muted} />
      </Pressable>
    </Link>
  );
  const chipRow = (title: string, ids: readonly MobileCalcId[], starred: boolean) =>
    ids.length === 0 ? null : (
      <View style={{ gap: space.sm }}>
        <AppText variant="label" tone="muted" accessibilityRole="header">
          {title}
        </AppText>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm }} keyboardShouldPersistTaps="handled">
          {ids.map((id) => (
            <Link key={id} href={open(id)} asChild>
              <Pressable
                accessibilityRole="link"
                style={{ minHeight: layout.touch, flexDirection: "row", alignItems: "center", gap: space.xs, paddingHorizontal: space.lg, borderRadius: radius.pill, borderWidth: borderWidth.hairline, borderColor: c.line, backgroundColor: c.surface }}
              >
                {starred ? <Icon name="starFilled" size={14} color={c.accent} /> : null}
                <AppText variant="caption">{t(`calc.calculators.${id}.name`)}</AppText>
              </Pressable>
            </Link>
          ))}
        </ScrollView>
      </View>
    );
  return (
    <Screen keyboardShouldPersistTaps="handled">
      <Field
        label={t("calc.index.searchLabel")}
        placeholder={t("calc.index.searchPlaceholder")}
        value={query}
        onChangeText={setQuery}
        autoCorrect={false}
        returnKeyType="search"
        clearButtonMode="while-editing"
      />
      {searching ? (
        visible.length === 0 ? (
          <EmptyState icon="calculators" text={t("calc.index.searchEmpty")} />
        ) : (
          <View style={panel}>
            {visible.map(({ id }, index) => toolRow(id, index))}
          </View>
        )
      ) : (
        <>
          {chipRow(t("calc.hub.favouritesTitle"), favourites, true)}
          {chipRow(t("calc.hub.recentTitle"), recent.filter((id) => !favourites.includes(id)), false)}
          <View style={{ gap: space.sm }}>
            <AppText variant="title" accessibilityRole="header">
              {t("calc.hub.featuredTitle")}
            </AppText>
            {MOBILE_FEATURED.map((id) => {
              const value = calcExample(id);
              if (value === null) return null;
              const copy = (k: "benefit" | "example" | "unit") => t(`calc.hub.featured.${id}.${k}`);
              return (
                <Link key={id} href={open(id)} asChild>
                  <Pressable
                    accessibilityRole="link"
                    accessibilityLabel={`${t(`calc.calculators.${id}.name`)}. ${copy("example")}: ${value} ${copy("unit")}`}
                    style={({ pressed }) => ({ ...panel, padding: space.lg, gap: space.sm, backgroundColor: pressed ? c.zebra : c.surface })}
                  >
                    <AppText variant="label">{t(`calc.calculators.${id}.name`)}</AppText>
                    <AppText variant="caption" tone="muted">
                      {copy("benefit")}
                    </AppText>
                    <AppText variant="caption" tone="muted">
                      {`${t("calc.hub.exampleLabel")}: ${copy("example")}`}
                    </AppText>
                    <BigNumber value={value} unit={copy("unit")} />
                  </Pressable>
                </Link>
              );
            })}
          </View>
          <View style={{ gap: space.sm }}>
            <AppText variant="title" accessibilityRole="header">
              {t("calc.hub.allTitle")}
            </AppText>
            {MOBILE_CALC_GOALS.map((goal) => {
              const ids = MOBILE_CALCULATORS.filter((calc) => MOBILE_CALC_GOAL[calc.id] === goal).map((calc) => calc.id);
              if (ids.length === 0) return null;
              const isOpen = expanded === goal;
              return (
                <View key={goal} style={panel}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ expanded: isOpen }}
                    onPress={() => setExpanded(isOpen ? null : goal)}
                    style={({ pressed }) => rowStyle(pressed, true)}
                  >
                    <View style={{ flex: 1, gap: space.xs }}>
                      <AppText variant="label">{t(`calc.hub.goals.${goal}.name`)}</AppText>
                      <AppText variant="caption" tone="muted">
                        {`${t(`calc.hub.goals.${goal}.hint`)} · ${t("calc.hub.countLabel").replace("{n}", String(ids.length))}`}
                      </AppText>
                    </View>
                    <Icon name="chevronRight" size={18} color={c.muted} />
                  </Pressable>
                  {isOpen ? ids.map((id, index) => toolRow(id, index + 1)) : null}
                </View>
              );
            })}
          </View>
        </>
      )}
    </Screen>
  );
}
