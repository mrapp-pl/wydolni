import { View } from "react-native";
import { t } from "@wydolni/ui-tokens/i18n";
import { space } from "@wydolni/ui-tokens";
import { acknowledgeDropped, useSyncState } from "@/lib/sync";
import { Button } from "./Button";
import { ErrorText } from "./ErrorText";
import { SyncBadge } from "./SyncBadge";
import { UpdatedLine } from "./UpdatedLine";

/**
 * Cichy stan świeżości danych pod nagłówkiem ekranu: „Zaktualizowano …” oraz, gdy odświeżenie się nie udało,
 * słowo „Bez połączenia” (stare dane zostają na ekranie). Zawija się przy dużej czcionce i wąskim ekranie.
 * Wpisy zapisane w telefonie bez połączenia: „W kolejce do zapisu: N” (kolejka offline, #2154).
 */
export function RefreshStatus({ updatedAt, refreshFailed }: { updatedAt: number; refreshFailed: boolean }) {
  const { pending, dropped } = useSyncState();
  return (
    <View style={{ gap: space.sm }}>
      {dropped > 0 ? (
        <View style={{ gap: space.xs }}>
          <ErrorText>{t("common.syncDropped", { count: dropped })}</ErrorText>
          <Button variant="ghost" label={t("common.syncDroppedOk")} onPress={acknowledgeDropped} />
        </View>
      ) : null}
      <View style={{ flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: space.sm }}>
        <SyncBadge
          state={pending > 0 ? "queued" : refreshFailed ? "offline" : "synced"}
          queued={pending}
          labels={{ synced: t("common.syncSynced"), queued: (count) => t("common.syncQueued", { count }), offline: t("common.syncOffline") }}
        />
        <UpdatedLine updatedAt={updatedAt} refreshFailed={refreshFailed} />
      </View>
    </View>
  );
}
