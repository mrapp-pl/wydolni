import { useState } from "react";
import { useRouter } from "expo-router";
import { Alert, Pressable, View } from "react-native";
import { dayHrLimit, formatKm } from "@wydolni/core/plan-week";
import { plannedMoveChange, type MoveOption } from "@wydolni/core/week-missed";
import { catalogCodeFromId, planDayHeadline, planDayOwnText, type PlanDayRow, type PlanDayStatus } from "@wydolni/data/plan";
import { layout, radius, space } from "@wydolni/ui-tokens";
import { t } from "@wydolni/ui-tokens/i18n";
import { openExternal } from "@/lib/openExternal";
import { unitHref } from "@/components/catalog/links";
import { AppText } from "@/components/ui/AppText";
import { Button } from "@/components/ui/Button";
import { ErrorText } from "@/components/ui/ErrorText";
import { attempt } from "@wydolni/data/attempt";
import { useAppTheme } from "@/theme";
import { type Athlete, repos } from "./data";
import { dayLabel, dayPaceText } from "./format";
import { Badge } from "@/components/ui/Badge";
import { BigNumber } from "@/components/ui/BigNumber";
import { CoachBubble } from "@/components/coach/Bubble";
import { IconTile } from "@/components/ui/IconTile";
import { useToast } from "@/components/ui/Toast";
import { Row } from "@/components/ui/Row";

export const isRaceDay = (row: PlanDayRow) => row.race_id !== null && row.catalog_unit_id === null;

/** Adres wersji web (plik FIT koduje tylko serwer web — licencja FIT SDK; w aplikacji nie ma SDK). */
const WEB_URL = process.env.EXPO_PUBLIC_WEB_URL?.replace(/\/$/, "") ?? null;

function openWatchExport() {
  Alert.alert(
    t("plan.workout.export"),
    t("plan.workout.mobileHint"),
    WEB_URL
      ? [
          { text: t("races.form.cancel"), style: "cancel" },
          { text: t("plan.workout.mobileOpen"), onPress: () => void openExternal(`${WEB_URL}/app/plan`) },
        ]
      : [{ text: t("common.ok") }],
  );
}
const tone = (s: PlanDayStatus) => (s === "done" ? "ok" : s === "changed" ? "accent" : s === "skipped" ? "warn" : "neutral");

/** Dzień planu w uproszczonej formie: jednostka, km, tempa z profilu, limit tętna, status. */
export function PlanDayItem({
  row,
  athlete,
  executedKm,
  raceName,
  onChanged,
  moveOptions,
  hideDone = false,
}: {
  row: PlanDayRow;
  athlete: Athlete;
  executedKm: number | null;
  raceName?: string;
  onChanged: () => void;
  /** Free days this planned session can move to (core `plannedMoveOptions`); omit or empty = no move action. */
  moveOptions?: readonly MoveOption[];
  /** The screen's primary button already marks this session as done. */
  hideDone?: boolean;
}) {
  const { c } = useAppTheme();
  const router = useRouter();
  const code = catalogCodeFromId(row.catalog_unit_id);
  const race = isRaceDay(row);
  const paces = race ? null : dayPaceText(row.intensity, code, athlete.zones.t10k);
  const hr = row.hr_limit ?? dayHrLimit(code, athlete.zones.hr?.zones, row.intensity);
  const [statusError, setStatusError] = useState(false);
  const [picking, setPicking] = useState(false);
  const [moveError, setMoveError] = useState(false);
  const toast = useToast();
  const canMove = row.status === "planned" && !race && !!moveOptions && moveOptions.length > 0;
  // Moving writes only the date; the toast offers undo, which writes the original date back.
  const moveTo = async (toDate: string) => {
    const chosen = moveOptions ? plannedMoveChange(row.id, row.day, toDate, moveOptions) : null;
    if (!chosen || chosen.action !== "move") return;
    const date = chosen.toDate;
    const from = row.day;
    const result = await attempt(() => repos.plan.update(row.id, { day: date }, row));
    setMoveError(!result.ok);
    if (!result.ok) {
      onChanged(); // the day may have changed meanwhile (e.g. a coach moved it): show the current one
      return;
    }
    setPicking(false);
    toast.show({
      message: t("plan.adapt.moved", { day: dayLabel(date) }),
      undoLabel: t("common.undo"),
      onUndo: () => {
        void attempt(() => repos.plan.update(row.id, { day: from }, result.value)).then((undone) => {
          if (undone.ok) toast.show({ message: t("plan.adapt.movedUndone") });
          onChanged();
        });
      },
    });
    onChanged();
  };
  const set = async (status: PlanDayStatus) => {
    const result = await attempt(() => repos.plan.setStatus(row.id, status));
    // A failed write leaves the row as it was; the user sees why and can tap again.
    setStatusError(!result.ok);
    if (result.ok) onChanged();
  };
  // Główny tekst = zadanie na dziś; kod i nazwa z katalogu tylko jako mała etykieta pod spodem.
  const head = planDayHeadline(row, raceName);
  const catalog = head.catalog;
  const ownText = planDayOwnText(row);
  return (
    <View style={{ gap: space.xs }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
        <IconTile icon={race ? "races" : "run"} domain="move" size={44} />
        {/* The distance goes under the name when both do not fit (long race names, large text). */}
        <View style={{ flex: 1, flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: space.sm }}>
          <AppText variant="title" style={{ flexGrow: 1, flexShrink: 1 }}>
            {head.text}
          </AppText>
          {head.km !== null ? <BigNumber value={formatKm(head.km)} unit="km" size="tile" /> : null}
        </View>
      </View>
      {race || row.status !== "planned" ? (
        <Row>
          {race ? <Badge tone="accent">{t("plan.day.race")}</Badge> : null}
          {row.status !== "planned" ? <Badge tone={tone(row.status)}>{t(`plan.status.${row.status}`)}</Badge> : null}
        </Row>
      ) : null}
      {catalog ? (
        // Etykieta katalogu prowadzi do ekranu jednostki (opis, cel, tempa z profilu). Mały tekst, ale cel dotyku 44 px.
        <Pressable
          accessibilityRole="link"
          accessibilityLabel={t("plan.day.catalogLabel", { code: catalog.code, name: catalog.name ? `: ${catalog.name}` : "" })}
          onPress={() => router.push(unitHref(catalog.code))}
          style={({ pressed }) => ({
            alignSelf: "flex-start",
            flexDirection: "row",
            alignItems: "center",
            minHeight: layout.touch,
            gap: space.xs,
            opacity: pressed ? 0.6 : 1,
          })}
        >
          <View style={{ backgroundColor: c.zebra, borderRadius: radius.pill, paddingHorizontal: 6 }}>
            <AppText variant="caption">{catalog.code}</AppText>
          </View>
          {catalog.name ? (
            <AppText variant="caption" tone="muted" style={{ textDecorationLine: "underline", flexShrink: 1 }}>
              {catalog.name}
            </AppText>
          ) : null}
        </Pressable>
      ) : null}
      {paces || hr ? (
        <AppText variant="number">
          {[paces, hr ? t("plan.day.hrLimit", { bpm: hr }) : null].filter(Boolean).join(" · ")}
        </AppText>
      ) : null}
      {ownText ? <AppText>{ownText}</AppText> : null}
      {row.coach_note ? <CoachBubble text={row.coach_note} author={t("coachHub.plan.coachNote")} /> : null}
      {executedKm !== null ? (
        <AppText variant="caption" tone="ok">
          {t("plan.day.executed", { km: formatKm(executedKm) })}
        </AppText>
      ) : null}
      {statusError ? <ErrorText>{t("common.saveError")}</ErrorText> : null}
      {moveError ? <ErrorText>{t("plan.adapt.moveError")}</ErrorText> : null}
      {picking && moveOptions ? (
        <View accessibilityRole="menu" style={{ gap: space.xs }}>
          <AppText variant="caption">{t("plan.adapt.chooseDayLead")}</AppText>
          <Row>
            {moveOptions.map((o) => (
              <Button
                key={o.date}
                label={o.flag === "adjacent-hard" ? t("plan.adapt.chooseDayCaution", { day: dayLabel(o.date) }) : dayLabel(o.date)}
                accessibilityLabel={o.flag === "adjacent-hard" ? t("plan.adapt.chooseDayCaution", { day: dayLabel(o.date) }) : t("plan.adapt.chooseDayOption", { day: dayLabel(o.date) })}
                variant="secondary"
                onPress={() => void moveTo(o.date)}
              />
            ))}
          </Row>
        </View>
      ) : null}
      <Row>
        {row.status !== "done" && !hideDone ? <Button label={t("plan.status.done")} variant="secondary" onPress={() => set("done")} /> : null}
        {row.status !== "skipped" ? <Button label={t("plan.status.skipped")} variant="ghost" onPress={() => set("skipped")} /> : null}
        {row.status !== "planned" ? <Button label={t("plan.status.planned")} variant="ghost" onPress={() => set("planned")} /> : null}
        {canMove ? <Button label={t("plan.adapt.moveLabel")} variant="ghost" onPress={() => setPicking((v) => !v)} /> : null}
        {!race && row.planned_distance_m ? <Button label={t("plan.workout.export")} variant="ghost" onPress={openWatchExport} /> : null}
      </Row>
    </View>
  );
}
