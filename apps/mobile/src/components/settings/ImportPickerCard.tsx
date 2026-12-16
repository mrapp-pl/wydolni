import { useEffect, useState } from "react";
import { View } from "react-native";
import { useRouter } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { DEVICE_SOURCES, IMPORT_DEVICES, isImportDevice, type ImportDevice, type ImportSource } from "@wydolni/core/import-picker";
import { space } from "@wydolni/ui-tokens";
import { t } from "@wydolni/ui-tokens/i18n";
import { Chips } from "@/components/nutrition/parts";
import { AppText } from "@/components/ui/AppText";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";

// "Czym mierzysz?" on the phone Połączenia (#2190), same table as the web panel (core `import-picker`).
// The choice is a device-only UI preference (`wydolni:` prefix → cleared by "Usuń wszystkie dane").
const KEY = "wydolni:connectionsDevice";

/** Cards on this screen that a source can scroll to; the rest are routes or the web panel. */
export type PhoneImportCard = "garmin" | "bodyCsv" | "foodCsv";
const SOURCE_CARD: Partial<Record<ImportSource, PhoneImportCard>> = { garminExport: "garmin", bodyCsv: "bodyCsv", foodCsv: "foodCsv" };

const PHONE_HINT: Partial<Record<ImportDevice, "apple" | "foodApp">> = { apple: "apple", foodApp: "foodApp" };

export function ImportPickerCard({ onShowCard }: { onShowCard: (card: PhoneImportCard) => void }) {
  const router = useRouter();
  const [device, setDevice] = useState<ImportDevice | null>(null);
  useEffect(() => {
    AsyncStorage.getItem(KEY).then(
      (raw) => {
        if (isImportDevice(raw)) setDevice(raw);
      },
      () => undefined,
    );
  }, []);
  const sources = device ? DEVICE_SOURCES[device] : [];
  const cards = sources.map((s) => SOURCE_CARD[s]).filter((c): c is PhoneImportCard => c !== undefined);
  const hint = device ? (PHONE_HINT[device] ? t(`settings.connections.picker.hintsPhone.${PHONE_HINT[device]}`) : t(`settings.connections.picker.hints.${device}`)) : null;
  return (
    <Card>
      <AppText variant="title">{t("settings.connections.picker.title")}</AppText>
      <AppText tone="muted">{t("settings.connections.picker.lead")}</AppText>
      <Chips
        label={t("settings.connections.picker.chipsLabel")}
        value={device}
        options={IMPORT_DEVICES.map((d) => ({ value: d, label: t(`settings.connections.picker.devices.${d}`) }))}
        onChange={(d) => {
          setDevice(d);
          AsyncStorage.setItem(KEY, d).catch(() => undefined);
          const first = DEVICE_SOURCES[d].map((s) => SOURCE_CARD[s]).find((c) => c !== undefined);
          if (first) onShowCard(first);
        }}
      />
      {hint ? (
        <View accessibilityLiveRegion="polite" style={{ gap: space.sm }}>
          <AppText>{hint}</AppText>
          {sources.includes("activityFiles") ? (
            <Button label={t("settings.connections.picker.openJournal")} variant="secondary" onPress={() => router.navigate("/dziennik")} />
          ) : null}
          {cards.length > 0 ? <Button label={t("settings.connections.picker.showCardPhone")} variant="secondary" onPress={() => onShowCard(cards[0]!)} /> : null}
        </View>
      ) : null}
    </Card>
  );
}
