import { View } from "react-native";
import { t } from "@wydolni/ui-tokens/i18n";
import { space } from "@wydolni/ui-tokens";
import { SyncBadge } from "./SyncBadge";
import { UpdatedLine } from "./UpdatedLine";

/**
 * Cichy stan świeżości danych pod nagłówkiem ekranu: „Zaktualizowano …” oraz, gdy odświeżenie się nie udało,
 * słowo „Bez połączenia” (stare dane zostają na ekranie). Zawija się przy dużej czcionce i wąskim ekranie.
 */
export function RefreshStatus({ updatedAt, refreshFailed }: { updatedAt: number; refreshFailed: boolean }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: space.sm }}>
      <SyncBadge
        state={refreshFailed ? "offline" : "synced"}
        labels={{ synced: t("common.syncSynced"), queued: (count) => t("common.syncQueued", { count }), offline: t("common.syncOffline") }}
      />
      <UpdatedLine updatedAt={updatedAt} refreshFailed={refreshFailed} />
    </View>
  );
}
