import { useRef, useState } from "react";
import { View } from "react-native";
import { space } from "@wydolni/ui-tokens";
import { t } from "@wydolni/ui-tokens/i18n";
import { AppText } from "@/components/ui/AppText";
import { FitbitImportCard } from "@/components/settings/FitbitImportCard";
import { GarminImportCard } from "@/components/settings/GarminImportCard";
import { PolarImportCard } from "@/components/settings/PolarImportCard";
import { WellnessCsvImportCard } from "@/components/settings/WellnessCsvImportCard";
import { NutritionCsvImportCard } from "@/components/settings/NutritionCsvImportCard";
import { ImportedDataCard } from "@/components/settings/ImportedDataCard";
import { Screen, type ScreenHandle } from "@/components/ui/Screen";
import { ImportPickerCard, type PhoneImportCard } from "@/components/settings/ImportPickerCard";

/** Połączenia (ux-kierunek §5.7): import plików w jednym miejscu, tak jak `/app/polaczenia` w panelu web. */
export default function ConnectionsScreen() {
  const [importVersion, setImportVersion] = useState(0);
  // "Czym mierzysz?" scrolls to the card for the chosen device (#2190): positions come from each card's layout.
  const scroll = useRef<ScreenHandle>(null);
  const positions = useRef<Partial<Record<PhoneImportCard, number>>>({});
  return (
    <Screen scrollRef={scroll}>
      <AppText tone="muted">{t("settings.connections.lead")}</AppText>
      <ImportPickerCard
        onShowCard={(card) => {
          const y = positions.current[card];
          if (y !== undefined) scroll.current?.scrollTo({ y: Math.max(0, y - space.sm), animated: true });
        }}
      />
      <View onLayout={(e) => { positions.current.garminExport = e.nativeEvent.layout.y; }}>
        <GarminImportCard onSaved={() => setImportVersion((v) => v + 1)} />
      </View>
      <View onLayout={(e) => { positions.current.fitbitExport = e.nativeEvent.layout.y; }}>
        <FitbitImportCard onSaved={() => setImportVersion((v) => v + 1)} />
      </View>
      <PolarImportCard onSaved={() => setImportVersion((v) => v + 1)} />
      <View onLayout={(e) => { positions.current.bodyCsv = e.nativeEvent.layout.y; }}>
        <WellnessCsvImportCard onSaved={() => setImportVersion((v) => v + 1)} />
      </View>
      <View onLayout={(e) => { positions.current.foodCsv = e.nativeEvent.layout.y; }}>
        <NutritionCsvImportCard />
      </View>
      <ImportedDataCard refreshKey={importVersion} />
    </Screen>
  );
}
