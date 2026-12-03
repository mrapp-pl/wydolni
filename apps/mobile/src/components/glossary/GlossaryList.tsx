import { useState } from "react";
import { Pressable, View } from "react-native";
import { findTerms, GLOSSARY } from "@wydolni/core/glossary";
import { borderWidth, layout, radius, space } from "@wydolni/ui-tokens";
import { t, tp } from "@wydolni/ui-tokens/i18n";
import { AppText } from "@/components/ui/AppText";
import { Field } from "@/components/ui/Field";
import { Icon } from "@/components/ui/Icon";
import { Screen } from "@/components/ui/Screen";
import { useAppTheme } from "@/theme";

/** Słownik biegacza (jak /slownik na WWW): wyszukiwarka po haśle i aliasach (bez polskich znaków i wielkości liter) + rozwijane definicje. */
export function GlossaryList() {
  const { c } = useAppTheme();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const terms = findTerms(GLOSSARY, query);

  return (
    <Screen>
      <Field label={t("calc.glossary.filterLabel")} value={query} onChangeText={setQuery} returnKeyType="search" autoCorrect={false} autoCapitalize="none" clearButtonMode="while-editing" />
      <AppText tone="muted" accessibilityLiveRegion="polite">
        {tp("calc.glossary.filterCount", terms.length)}
      </AppText>

      {terms.length === 0 ? (
        <AppText tone="muted" style={{ textAlign: "center", paddingVertical: space.xl }}>
          {t("calc.glossary.filterEmpty")}
        </AppText>
      ) : (
        <View style={{ backgroundColor: c.surface, borderColor: c.line, borderWidth: borderWidth.hairline, borderRadius: radius.card, overflow: "hidden" }}>
          {terms.map((entry, index) => {
            const expanded = open === entry.term;
            return (
              <View key={entry.term} style={{ borderTopWidth: index === 0 ? 0 : borderWidth.hairline, borderTopColor: c.line }}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ expanded }}
                  onPress={() => setOpen(expanded ? null : entry.term)}
                  style={({ pressed }) => ({
                    minHeight: layout.touch + space.md,
                    flexDirection: "row",
                    alignItems: "center",
                    gap: space.md,
                    paddingHorizontal: space.lg,
                    paddingVertical: space.sm,
                    backgroundColor: pressed ? c.zebra : "transparent",
                  })}
                >
                  <AppText variant="label" style={{ flex: 1 }}>
                    {entry.term}
                  </AppText>
                  <View style={expanded ? { transform: [{ rotate: "90deg" }] } : undefined}>
                    <Icon name="chevronRight" size={18} color={c.muted} />
                  </View>
                </Pressable>
                {expanded ? (
                  <View style={{ paddingHorizontal: space.lg, paddingBottom: space.md, gap: space.sm }}>
                    <AppText>{entry.definition}</AppText>
                    {entry.aliases?.length ? (
                      <AppText variant="caption" tone="muted">
                        {t("calc.glossary.alsoKnownAs")} {entry.aliases.join(", ")}
                      </AppText>
                    ) : null}
                  </View>
                ) : null}
              </View>
            );
          })}
        </View>
      )}
    </Screen>
  );
}
