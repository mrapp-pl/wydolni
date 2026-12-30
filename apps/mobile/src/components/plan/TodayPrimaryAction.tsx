import { useState } from "react";
import { router } from "expo-router";
import { View } from "react-native";
import { MORNING_END_HOUR, type TodayActionKind } from "@wydolni/core/today-focus";
import { attempt } from "@wydolni/data/attempt";
import { space } from "@wydolni/ui-tokens";
import { t } from "@wydolni/ui-tokens/i18n";
import { Button } from "@/components/ui/Button";
import { ErrorText } from "@/components/ui/ErrorText";

const HREF = {
  adjust: "/plan",
  strength: "/silownia",
  meal: "/zywienie?focus=meal",
  // Weight and sleep are entered in today's sheet of the calendar.
  weight: "/kalendarz?waga=1",
  workout: "/dziennik",
} as const;

/**
 * The one primary button of the phone Today screen (#2422). Which action it is comes from core (`todayActions`, the same
 * rule as the web panel); this component only words it and opens the existing screens.
 */
export function TodayPrimaryAction({
  kind,
  hour,
  sessionName,
  raceId,
  onConfirm,
}: {
  kind: TodayActionKind;
  hour: number | null;
  /** Name of the session "Zrobione" marks: away from its card the button has to say what it marks. */
  sessionName: string | null;
  raceId: string | null;
  onConfirm: () => Promise<unknown>;
}) {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const label =
    kind === "race" ? t("dashboard.focus.race")
    : kind === "confirm" ? (sessionName ? t("dashboard.focus.confirmNamed", { what: sessionName }) : t("dashboard.focus.confirm"))
    : kind === "strength" ? t("strength.today.open")
    : kind === "meal" ? (hour !== null && hour < MORNING_END_HOUR ? t("dashboard.focus.breakfast") : t("dashboard.focus.meal"))
    : t(`dashboard.focus.${kind}`);
  const press = async () => {
    if (kind === "race") return router.navigate(raceId ? `/start/${raceId}` : "/starty");
    if (kind !== "confirm") return router.navigate(HREF[kind]);
    setBusy(true);
    const result = await attempt(onConfirm);
    setFailed(!result.ok);
    setBusy(false);
  };
  return (
    <View style={{ gap: space.xs }}>
      <Button label={label} disabled={busy} onPress={() => void press()} />
      {failed ? <ErrorText>{t("common.saveError")}</ErrorText> : null}
    </View>
  );
}
