import { View } from "react-native";
import { shoeChoices, shoeName, type Shoe } from "@wydolni/data/shoes";
import { space } from "@wydolni/ui-tokens";
import { t } from "@wydolni/ui-tokens/i18n";
import { Chips } from "@/components/nutrition/parts";
import { AppText } from "@/components/ui/AppText";

/** Wybór pary butów przy treningu (aktywne + już przypisana wycofana). Bez par do wyboru nic nie pokazuje. */
export function ShoePicker({
  shoes,
  value,
  onChange,
  hint,
}: {
  shoes: readonly Shoe[];
  value: string | null;
  onChange: (id: string | null) => void;
  hint?: boolean;
}) {
  const choices = shoeChoices(shoes, value);
  if (!choices.length) return null;
  const options = [
    { value: "", label: t("journal.shoe.none") },
    ...choices.map((s) => ({
      value: s.id,
      label: s.status === "active" ? shoeName(s) : t("journal.shoe.retired", { name: shoeName(s) }),
    })),
  ];
  return (
    <View style={{ gap: space.xs }}>
      <Chips label={t("journal.shoe.label")} options={options} value={value ?? ""} onChange={(id) => onChange(id || null)} />
      {hint ? (
        <AppText variant="caption" tone="muted">
          {t("journal.shoe.hint")}
        </AppText>
      ) : null}
    </View>
  );
}
