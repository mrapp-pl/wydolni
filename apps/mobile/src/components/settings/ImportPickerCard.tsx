import { useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import { hasPhoneSteps, IMPORT_DEVICES, phoneSources, type ImportDevice, type ImportSource } from "@wydolni/core/import-picker";
import { space } from "@wydolni/ui-tokens";
import { t } from "@wydolni/ui-tokens/i18n";
import { AppText } from "@/components/ui/AppText";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { FilterChip } from "@/components/ui/FilterChip";

/** Cards on the phone Połączenia that a source can scroll to; workouts open the journal. */
export type PhoneImportCard = Exclude<ImportSource, "activityFiles" | "appleExport">;

const stepsOf = (d: ImportDevice) =>
  (hasPhoneSteps(d) ? t(`settings.connections.picker.stepsPhone.${d}`) : t(`settings.connections.picker.steps.${d}`)).split("\n");

/** "Czym mierzysz?" (#2190): steps for the chosen device and buttons to its import. Same table as the web panel (core). */
export function ImportPickerCard({ onShowCard }: { onShowCard: (card: PhoneImportCard) => void }) {
  const router = useRouter();
  const [device, setDevice] = useState<ImportDevice | null>(null);
  const open = (source: ImportSource) => {
    if (source === "activityFiles") router.navigate("/dziennik");
    else if (source !== "appleExport") onShowCard(source);
  };
  return (
    <Card>
      <AppText variant="title">{t("settings.connections.picker.title")}</AppText>
      <AppText tone="muted">{t("settings.connections.picker.lead")}</AppText>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
        {IMPORT_DEVICES.map((d) => (
          <FilterChip key={d} label={t(`settings.connections.picker.devices.${d}`)} selected={device === d} onPress={() => setDevice(d)} />
        ))}
      </View>
      {device ? (
        <View accessibilityLiveRegion="polite" style={{ gap: space.sm }}>
          {stepsOf(device).map((step, i) => (
            <AppText key={step}>{`${i + 1}. ${step}`}</AppText>
          ))}
          {phoneSources(device).map((source) => (
            <Button key={source} variant="secondary" label={t(source === "foodCsv" ? "settings.connections.picker.openFoodPhone" : `settings.connections.picker.open.${source}`)} onPress={() => open(source)} />
          ))}
        </View>
      ) : null}
    </Card>
  );
}
