import type { ReactNode } from "react";
import { Stack, useRouter } from "expo-router";
import { Pressable, View } from "react-native";
import { EXAMPLE_10K_SECONDS } from "@wydolni/core/calculators";
import { CATALOG, isRotatedUnit, LEVELS, UNIT_CATEGORIES, unitPaces, type CatalogUnit } from "@wydolni/core/catalog";
import { t10kFromResult } from "@wydolni/core/paces";
import { formatPaceRange } from "@wydolni/core/plan-week";
import { formatDuration, formatPace } from "@wydolni/core/time";
import { borderWidth, layout, radius, space } from "@wydolni/ui-tokens";
import { t } from "@wydolni/ui-tokens/i18n";
import { ResultRow } from "@/components/calc/parts";
import { loadAthlete, useLocalData } from "@/components/plan/data";
import { AppText } from "@/components/ui/AppText";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Screen } from "@/components/ui/Screen";
import { useAppTheme } from "@/theme";
import { unitHref } from "./links";

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={{ gap: space.sm }}>
      <AppText variant="title" accessibilityRole="header">
        {title}
      </AppText>
      {children}
    </View>
  );
}

const bullet = (text: string) => (
  <View key={text} style={{ flexDirection: "row", gap: space.sm }}>
    <AppText>•</AppText>
    <AppText style={{ flex: 1 }}>{text}</AppText>
  </View>
);

/** Tempa: z profilu (T10K z wyniku bazowego), a bez niego przykładowe dla poziomów A/B/C — jak /katalog/[kod]. */
function Paces({ unit }: { unit: CatalogUnit }) {
  const router = useRouter();
  const { data } = useLocalData(loadAthlete);
  if (unit.paceZones.length === 0) {
    return (
      <Section title={t("calc.catalog.examplePaces")}>
        <AppText tone="muted">{t("calc.catalog.byEffort")}</AppText>
      </Section>
    );
  }
  // Do wczytania profilu nic nie pokazujemy — inaczej przykłady mignęłyby przed tempami użytkownika.
  if (!data) return null;
  const perKm = t("calc.common.perKm");
  const t10k = data.zones.t10k;

  if (t10k !== null) {
    const paces = unitPaces(unit, t10k);
    return (
      <Section title={t("calc.catalog.yourPaces")}>
        <AppText tone="muted">{t("calc.catalog.yourPacesLead", { pace: formatPace(t10k) })}</AppText>
        <Card style={{ gap: 0, paddingVertical: space.sm }}>
          {unit.paceZones.map((zone, i) => {
            const range = paces[zone];
            return <ResultRow key={zone} first={i === 0} cells={[`${zone}`, range ? `${formatPaceRange(range)} ${perKm}` : "–"]} />;
          })}
        </Card>
      </Section>
    );
  }

  const examples = unit.levels.map((level) => {
    const seconds = EXAMPLE_10K_SECONDS[level];
    const base = t10kFromResult({ kind: "10k", timeSeconds: seconds });
    return { level, seconds, paces: base === null ? {} : unitPaces(unit, base) };
  });
  return (
    <Section title={t("calc.catalog.examplePaces")}>
      <AppText tone="muted">{t("calc.catalog.examplePacesLead")}</AppText>
      <Card style={{ gap: 0, paddingVertical: space.sm }}>
        <ResultRow header first cells={[t("calc.catalog.level"), ...unit.paceZones.map((zone) => `${zone} ${perKm}`)]} />
        {examples.map(({ level, seconds, paces }) => (
          <ResultRow
            key={level}
            cells={[
              t("calc.catalog.exampleLevel", { level, time: formatDuration(seconds) }),
              ...unit.paceZones.map((zone) => {
                const range = paces[zone];
                return range ? formatPaceRange(range) : "–";
              }),
            ]}
          />
        ))}
      </Card>
      <AppText tone="muted">{t("calc.catalog.noProfilePaces")}</AppText>
      <View style={{ alignSelf: "flex-start" }}>
        <Button label={t("calc.catalog.openProfile")} variant="secondary" onPress={() => router.push("/wiecej/profil")} />
      </View>
    </Section>
  );
}

/** Jednostka katalogu: opis, cel, kiedy stosować, tempa i inne jednostki tej kategorii. */
export function UnitScreen({ unit }: { unit: CatalogUnit }) {
  const { c } = useAppTheme();
  const router = useRouter();
  const categoryName = t(`calc.catalog.categoryNames.${unit.category}`);
  const avoided = LEVELS.filter((level) => !unit.levels.includes(level));
  const flags = [
    unit.quality ? t("calc.catalog.flags.quality") : null,
    unit.long ? t("calc.catalog.flags.long") : null,
    unit.insert ? t("calc.catalog.flags.insert") : null,
    isRotatedUnit(unit) ? t("calc.catalog.flags.rotated") : null,
  ].filter((flag): flag is string => flag !== null);
  const siblings = CATALOG.filter((u) => u.category === unit.category && u.code !== unit.code);
  const facts = [
    { label: t("calc.catalog.category"), value: `${unit.category} · ${categoryName}` },
    { label: t("calc.catalog.intensity"), value: unit.intensity },
    ...(unit.recovery ? [{ label: t("calc.catalog.recovery"), value: unit.recovery }] : []),
    { label: t("calc.catalog.phases"), value: unit.phases.map((p) => `${p} (${t(`calc.catalog.phaseNames.${p}`)})`).join(", ") },
    { label: t("calc.catalog.levels"), value: unit.levels.join(", ") },
  ];

  return (
    <Screen>
      <Stack.Screen options={{ title: unit.code }} />
      <View style={{ gap: space.xs }}>
        <AppText variant="heading" accessibilityRole="header">
          {unit.code} · {unit.name}
        </AppText>
        <AppText tone="muted">{unit.description}</AppText>
      </View>

      <Card style={{ flexDirection: "row", flexWrap: "wrap", rowGap: space.md, columnGap: space.lg }}>
        {facts.map((row) => (
          <View key={row.label} style={{ minWidth: "40%", flexGrow: 1, flexBasis: "40%", gap: 2 }}>
            <AppText variant="caption" tone="muted">
              {row.label}
            </AppText>
            <AppText variant="label">{row.value}</AppText>
          </View>
        ))}
      </Card>

      <Section title={t("calc.catalog.goal")}>
        <AppText>{t(`calc.catalog.goals.${unit.category}`)}</AppText>
      </Section>

      <Section title={t("calc.catalog.when")}>
        <View style={{ gap: space.xs }}>
          {bullet(`${t("calc.catalog.phases")}: ${unit.phases.map((p) => t(`calc.catalog.phaseNames.${p}`)).join(", ")}.`)}
          {avoided.length > 0 ? bullet(t("calc.catalog.notFor", { levels: avoided.join(", ") })) : null}
          {flags.map(bullet)}
        </View>
        <View style={{ backgroundColor: c.zebra, borderRadius: radius.control, padding: space.md, gap: space.xs }}>
          <AppText variant="caption" tone="muted">
            {t("calc.catalog.categoryRules")}: {categoryName}
          </AppText>
          <AppText>{UNIT_CATEGORIES[unit.category].guidance}</AppText>
        </View>
      </Section>

      <Paces unit={unit} />

      {siblings.length > 0 ? (
        <Section title={t("calc.catalog.sameCategory", { category: categoryName })}>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
            {siblings.map((u) => (
              <Pressable
                key={u.code}
                onPress={() => router.push(unitHref(u.code))}
                accessibilityRole="link"
                accessibilityLabel={`${u.code} ${u.name}`}
                style={({ pressed }) => ({
                  minHeight: layout.touch,
                  minWidth: layout.touch,
                  paddingHorizontal: space.md,
                  alignItems: "center",
                  justifyContent: "center",
                  borderRadius: radius.control,
                  borderWidth: borderWidth.hairline,
                  borderColor: c.line,
                  backgroundColor: pressed ? c.zebra : c.surface,
                })}
              >
                <AppText variant="number">{u.code}</AppText>
              </Pressable>
            ))}
          </View>
        </Section>
      ) : null}
    </Screen>
  );
}
