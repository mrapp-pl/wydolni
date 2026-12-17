import { useState } from "react";
import { Pressable, View } from "react-native";
import { invalidFields, setsToNumber } from "@wydolni/core/strength-paste";
import { groupPickOptions, pickerOptions, togglePick, type LibraryEntry, type PickOption } from "@wydolni/core/strength-library";
import { borderWidth, layout, space } from "@wydolni/ui-tokens";
import { t } from "@wydolni/ui-tokens/i18n";
import { AppText } from "@/components/ui/AppText";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Checkbox";
import { Field } from "@/components/ui/Field";
import { Icon } from "@/components/ui/Icon";
import { useAppTheme } from "@/theme";

export interface PickedPlan {
  picked: PickOption[];
  sets: number | null;
  repsText: string;
}

function optionLabel(o: PickOption, showDetail: boolean): string {
  return [o.name, showDetail ? o.detail : "", o.videoUrl !== "" ? t("strength.picker.video") : ""].filter((x) => x !== "").join(" · ");
}

/**
 * Phone sheet for adding several exercises to a session at once: the own library grouped by muscle group, a search over
 * the library and the app catalog, and one sets × reps value for all ticked exercises so they can be logged right away.
 */
export function LibraryPickerSheet({
  visible,
  label,
  library,
  onAdd,
  onClose,
}: {
  visible: boolean;
  label: string;
  library: readonly LibraryEntry[];
  onAdd: (plan: PickedPlan) => void;
  onClose: () => void;
}) {
  const { c } = useAppTheme();
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState<PickOption[]>([]);
  const [open, setOpen] = useState<string | null>(null);
  const [sets, setSets] = useState("3");
  const [reps, setReps] = useState("10");
  const [tried, setTried] = useState(false);
  const q = query.trim();
  const { library: own, catalog } = pickerOptions(q, library);
  const bad = invalidFields({ repsText: reps, sets, rir: "", tempo: "", restText: "", loadText: "" });
  const setsBad = bad.includes("sets") || (sets.trim() !== "" && setsToNumber(sets) === null);
  const repsBad = bad.includes("repsText");

  const row = (o: PickOption, showDetail: boolean) => (
    <Checkbox
      key={o.id}
      checked={picked.some((p) => p.id === o.id)}
      onChange={(on) => setPicked((list) => togglePick(list, o, on))}
      label={optionLabel(o, showDetail)}
    />
  );

  function submit() {
    setTried(true);
    if (picked.length === 0 || setsBad || repsBad) return;
    onAdd({ picked, sets: setsToNumber(sets), repsText: reps.trim() });
    setPicked([]);
    setQuery("");
    setTried(false);
  }

  return (
    <BottomSheet visible={visible} onClose={onClose} closeLabel={t("strength.picker.close")} title={t("strength.picker.title", { label })}>
      <AppText variant="title">{t("strength.picker.title", { label })}</AppText>
      <Field
        label={t("strength.picker.searchLabel")}
        placeholder={t("strength.picker.searchPlaceholder")}
        value={query}
        onChangeText={setQuery}
        autoCorrect={false}
        autoCapitalize="none"
        returnKeyType="search"
      />
      {library.length === 0 && q === "" ? <AppText tone="muted">{t("strength.picker.emptyLibraryPhone")}</AppText> : null}
      {own.length > 0 && q === ""
        ? groupPickOptions(own, t("strength.library.noGroup")).map(({ group, options }) => {
            const expanded = open === group;
            return (
              <View key={group} style={{ gap: space.xs }}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ expanded }}
                  accessibilityLabel={t(expanded ? "strength.picker.collapse" : "strength.picker.expand", { group })}
                  onPress={() => setOpen(expanded ? null : group)}
                  style={{ minHeight: layout.touch, flexDirection: "row", alignItems: "center", justifyContent: "space-between", borderTopWidth: borderWidth.hairline, borderColor: c.line }}
                >
                  <AppText variant="label">{`${group} · ${options.length}`}</AppText>
                  <View style={{ transform: [{ rotate: expanded ? "90deg" : "0deg" }] }}>
                    <Icon name="chevronRight" size={20} color={c.muted} />
                  </View>
                </Pressable>
                {expanded ? options.map((o) => row(o, false)) : null}
              </View>
            );
          })
        : null}
      {own.length > 0 && q !== "" ? (
        <View style={{ gap: space.xs }}>
          <AppText variant="caption" tone="muted">{t("strength.picker.fromLibrary")}</AppText>
          {own.map((o) => row(o, true))}
        </View>
      ) : null}
      {catalog.length > 0 ? (
        <View style={{ gap: space.xs }}>
          <AppText variant="caption" tone="muted">{t("strength.picker.fromCatalog")}</AppText>
          {catalog.map((o) => row(o, true))}
        </View>
      ) : null}
      {q !== "" && own.length === 0 && catalog.length === 0 ? <AppText tone="muted">{t("strength.picker.noResults", { query: q })}</AppText> : null}

      <View style={{ flexDirection: "row", gap: space.sm }}>
        <View style={{ flex: 1 }}>
          <Field numeric keyboardType="number-pad" label={t("strength.picker.sets")} value={sets} onChangeText={setSets} error={tried && setsBad ? t("strength.picker.invalidSets") : undefined} />
        </View>
        <View style={{ flex: 1 }}>
          <Field numeric label={t("strength.picker.reps")} value={reps} onChangeText={setReps} error={tried && repsBad ? t("strength.picker.invalidReps") : undefined} />
        </View>
      </View>
      <AppText variant="caption" tone="muted">{t("strength.picker.defaultsHint")}</AppText>
      <AppText accessibilityLiveRegion="polite">{t("strength.picker.selected", { count: picked.length })}</AppText>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
        <Button label={t("strength.picker.add")} disabled={picked.length === 0} onPress={submit} />
        <Button variant="ghost" label={t("strength.picker.close")} onPress={onClose} />
      </View>
    </BottomSheet>
  );
}
