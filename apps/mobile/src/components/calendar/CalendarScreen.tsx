// Calendar tab on the phone: week list by default, month grid on tap, day sheet as a bottom sheet.
// Same day model as the web calendar (`nutritionCalendarMonth` via the shared `loadMonth`); no numbers are computed here.

import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { PanResponder, Pressable, View } from "react-native";
import { addMonths, formatDayLabel, formatMonthLabel, startOfMonth, weekRangeLabels, weekdayShort } from "@wydolni/core/calendar";
import { isHorizontalDrag, showTodayButton, swipeStep } from "@wydolni/core/calendar-nav";
import { addDays, localDay } from "@wydolni/core/local-day";
import { type NutritionCalendarCell, type NutritionCalendarMonth, calendarWeekOf, calendarWeekSummary, statusMark } from "@wydolni/core/nutrition-calendar";
import { createNutritionRepo } from "@wydolni/data/nutrition";
import { loadMonth } from "@wydolni/data/nutrition-calendar-load";
import { createWellnessRepo } from "@wydolni/data/wellness";
import { borderWidth, layout, radius, space } from "@wydolni/ui-tokens";
import { t } from "@wydolni/ui-tokens/i18n";
import { StrengthDayLinks } from "@/components/strength/StrengthDayLinks";
import { useConsents } from "@/components/legal/useConsents";
import { fmt } from "@/components/nutrition/parts";
import { AppText } from "@/components/ui/AppText";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { DayBody } from "@/components/calendar/DayBody";
import { DayStatusStrip } from "@/components/calendar/DayStatusStrip";
import { FoodBarMark, SessionDots } from "@/components/calendar/DayMarks";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Icon } from "@/components/ui/Icon";
import { LoadErrorState } from "@/components/ui/LoadErrorState";
import { LoadingState } from "@/components/ui/LoadingState";
import { Screen } from "@/components/ui/Screen";
import { ScreenRefresh } from "@/components/ui/ScreenRefresh";
import { Segmented } from "@/components/ui/Segmented";
import { UpdatedLine } from "@/components/ui/UpdatedLine";
import { store } from "@/lib/data";
import { useAppTheme } from "@/theme";
import { useStrengthOn } from "@/lib/coaching";
import { useModules } from "@/lib/modules";
import { isModuleVisible } from "@wydolni/core/app-modules";
import { cellLabel, dayLines, weekRow, weekRowLabel } from "./calendarText";

const WEEKDAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const;

type View_ = "week" | "month";

function useMonth(month: string, health: boolean | null, today: string, food: boolean) {
  const repos = useMemo(() => ({ store, nutrition: createNutritionRepo(store), wellness: createWellnessRepo(store) }), []);
  const [state, setState] = useState<{ month: string; data: NutritionCalendarMonth | null; failed: boolean; updatedAt: number | null } | null>(null);
  const [version, setVersion] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const [refreshFailed, setRefreshFailed] = useState(false);
  const strengthOn = useStrengthOn().on;
  // Reload whenever the tab gets focus again (a meal may have been logged on another tab).
  useFocusEffect(useCallback(() => setVersion((v) => v + 1), []));
  useEffect(() => {
    if (health === null) return;
    let cancelled = false;
    loadMonth(repos, month, health, today, strengthOn, food).then(
      (data) => {
        if (cancelled) return;
        setRefreshFailed(false);
        setState({ month, data, failed: false, updatedAt: Date.now() });
      },
      // A failed background reload keeps the data already on screen; only a first load shows the error state.
      () => !cancelled && setState((prev) => (prev && prev.month === month && prev.data ? { ...prev } : { month, data: null, failed: true, updatedAt: null })),
    );
    return () => {
      cancelled = true;
    };
  }, [repos, month, health, today, version, strengthOn, food]);
  /** Pull-to-refresh: reloads the month; on error the old data stays and only `refreshFailed` is set. */
  const refresh = useCallback(async () => {
    if (health === null) return;
    setRefreshing(true);
    try {
      const data = await loadMonth(repos, month, health, today, strengthOn, food);
      setRefreshFailed(false);
      setState({ month, data, failed: false, updatedAt: Date.now() });
    } catch {
      setRefreshFailed(true);
    } finally {
      setRefreshing(false);
    }
  }, [repos, month, health, today, strengthOn, food]);
  const current = state && state.month === month ? state : null;
  return { data: current?.data ?? null, failed: current?.failed ?? false, updatedAt: current?.updatedAt ?? null, refreshing, refreshFailed, refresh, retry: () => { setState(null); setVersion((v) => v + 1); } };
}

function weekLabel(week: NutritionCalendarCell[] | null): string {
  const range = weekRangeLabels(week);
  return range ? t("nutrition.calendar.weekRange", range) : "";
}

/** Trainings and races need no consent. Meals are read and shown only with the nutrition consent, weight and sleep with the health one. */
export function CalendarScreen() {
  const { c } = useAppTheme();
  const router = useRouter();
  const today = localDay();
  const [picked, setPicked] = useState<string | null>(null);
  const [view, setView] = useState<View_>("week");
  const [sheetDay, setSheetDay] = useState<string | null>(null);
  // "Zapisz wagę" on Today (?waga=1) opens today's sheet; the param is used up, so the next tap opens it again.
  const { waga } = useLocalSearchParams<{ waga?: string }>();
  if (waga === "1" && (sheetDay !== today || picked !== null)) {
    setPicked(null);
    setSheetDay(today);
  }
  useEffect(() => {
    if (waga === "1") router.setParams({ waga: "" });
  }, [waga, router]);
  const focus = picked ?? today;
  const { states } = useConsents();
  const health = states ? states.health_data.granted === true : null;
  const food = states?.nutrition_data.granted === true;
  const { modules } = useModules();
  const { data, failed, retry, refresh, refreshing, refreshFailed, updatedAt } = useMonth(startOfMonth(focus), health, today, food);

  const step = (dir: -1 | 1) => setPicked(view === "week" ? addDays(focus, dir * 7) : addMonths(startOfMonth(focus), dir));
  // Horizontal swipe changes the period (arrows stay); a vertical drag still scrolls and the day sheet is a separate Modal.
  const swipe = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_e, g) => isHorizontalDrag(g.dx, g.dy),
        onPanResponderRelease: (_e, g) => {
          const dir = swipeStep(g.dx, g.dy);
          if (dir !== 0) setPicked(view === "week" ? addDays(focus, dir * 7) : addMonths(startOfMonth(focus), dir));
        },
      }),
    [view, focus],
  );
  const week = data ? calendarWeekOf(data, focus) : null;
  const label = view === "month" ? formatMonthLabel(startOfMonth(focus)) : weekLabel(week);
  const weekSummary = view === "week" && week ? calendarWeekSummary(week) : null;
  const shown = weekSummary ?? data?.summary ?? null;
  const statusLine = !shown
    ? ""
    : [
        !food
          ? ""
          : shown.loggedDays === 0
          ? t(weekSummary ? "nutrition.calendar.weekEmpty" : "nutrition.calendar.empty")
          : shown.averageKcal === null
            ? t(weekSummary ? "nutrition.calendar.weekSummaryToday" : "nutrition.calendar.summaryToday")
            : t(weekSummary ? "nutrition.calendar.weekSummary" : "nutrition.calendar.summary", { logged: String(shown.loggedDays), onTarget: String(shown.onTargetDays), average: fmt(shown.averageKcal, 0) }),
        shown.partialDays > 0 ? t("nutrition.calendar.partialNote", { count: String(shown.partialDays) }) : "",
        weekSummary && weekSummary.plannedSessions > 0 ? t("nutrition.calendar.weekSessions", { count: String(weekSummary.plannedSessions) }) : "",
        !weekSummary && data && data.summary.keyDays.total > 0 ? t("nutrition.calendar.keyDaysSummary", { met: String(data.summary.keyDays.met), total: String(data.summary.keyDays.total) }) : "",
      ]
        .filter(Boolean)
        .join(" ");
  const sheetCell = data && sheetDay ? (data.weeks.flat().find((x) => x.date === sheetDay) ?? null) : null;

  const navButton = (dir: -1 | 1, labelKey: "prevWeek" | "nextWeek" | "prev" | "next") => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t(`nutrition.calendar.${labelKey}`)}
      onPress={() => step(dir)}
      style={{ width: layout.touch, minHeight: layout.touch, alignItems: "center", justifyContent: "center", borderRadius: radius.pill, backgroundColor: c.lane }}
    >
      <View style={{ transform: [{ rotate: dir === -1 ? "180deg" : "0deg" }] }}>
        <Icon name="chevronRight" size={18} color={c.ink} />
      </View>
    </Pressable>
  );

  return (
    <Screen refreshControl={<ScreenRefresh refreshing={refreshing} onRefresh={refresh} />}>
      <View accessibilityRole="toolbar" accessibilityLabel={view === "week" ? t("nutrition.calendar.weekNav") : t("nutrition.calendar.monthNav")} style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: space.sm }}>
        {navButton(-1, view === "week" ? "prevWeek" : "prev")}
        <AppText variant="title" style={{ flex: 1, textAlign: "center" }}>
          {label}
        </AppText>
        {navButton(1, view === "week" ? "nextWeek" : "next")}
      </View>
      {updatedAt !== null ? <UpdatedLine updatedAt={updatedAt} refreshFailed={refreshFailed} /> : null}
      {showTodayButton(view, focus, today) ? <Button variant="secondary" label={t("nutrition.calendar.today")} onPress={() => setPicked(null)} /> : null}
      <Segmented
        hideLabel
        label={t("nutrition.calendar.view.label")}
        value={view}
        onChange={setView}
        options={[
          { value: "week", label: t("nutrition.calendar.view.week") },
          { value: "month", label: t("nutrition.calendar.view.month") },
        ]}
      />
      {!data ? (
        failed ? <LoadErrorState onRetry={retry} /> : <LoadingState shape="cards" />
      ) : (
        <View {...swipe.panHandlers}>
        <Card>
          {view === "week" ? (
            <View accessibilityRole="list" accessibilityLabel={label}>
              {(week ?? []).map((cell, index) => {
                const row = weekRow(cell, health === true, today, food);
                const now = cell.date === today;
                return (
                  <Pressable
                    key={cell.date}
                    accessibilityRole="button"
                    accessibilityLabel={weekRowLabel(cell, health === true, food)}
                    accessibilityState={{ selected: now }}
                    onPress={() => setSheetDay(cell.date)}
                    android_ripple={{ color: c.lane }}
                    style={{ minHeight: layout.touch }}
                  >
                    {/* The layout sits on a View: a row that must hold on the web build too, not only on a device. */}
                    <View style={{ minHeight: layout.touch, paddingVertical: space.sm, borderTopWidth: index === 0 ? 0 : borderWidth.hairline, borderTopColor: c.line, flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: space.md }}>
                      <View style={{ minWidth: layout.touch, alignItems: "center", paddingVertical: space.xs, borderRadius: radius.control, backgroundColor: now ? c.ink : "transparent" }}>
                        <AppText variant="caption" tone="muted" style={now ? { color: c.bg } : undefined}>
                          {weekdayShort(cell.date).replace(".", "")}
                        </AppText>
                        <AppText variant="title" style={now ? { color: c.bg } : undefined}>
                          {String(Number(cell.date.slice(8)))}
                        </AppText>
                      </View>
                      {/* A basis, not flex: 1 — with large text the two lines move under the date instead of being squeezed. */}
                      <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: layout.touch * 4 }}>
                        <AppText variant="label" tone={cell.sessions?.length || cell.races.length > 0 ? "ink" : "muted"}>
                          {row.title}
                        </AppText>
                        {row.detail ? (
                          <AppText variant="caption" tone="muted">
                            {row.detail}
                          </AppText>
                        ) : null}
                      </View>
                      <SessionDots cell={cell} size={28} />
                    </View>
                  </Pressable>
                );
              })}
            </View>
          ) : (
            <View accessibilityRole="grid" accessibilityLabel={formatMonthLabel(data.month)} style={{ gap: space.xs }}>
              <View style={{ flexDirection: "row", gap: space.xs }}>
                {WEEKDAYS.map((d) => (
                  <AppText key={d} variant="caption" tone="muted" style={{ flex: 1, textAlign: "center" }}>
                    {t(`nutrition.calendar.weekday.${d}`)}
                  </AppText>
                ))}
              </View>
              {data.weeks.map((w) => (
                <View key={w[0]!.date} style={{ flexDirection: "row", gap: space.xs }}>
                  {w.map((cell) => (
                    <Pressable
                      key={cell.date}
                      accessibilityRole="button"
                      accessibilityLabel={cellLabel(cell, health === true, food)}
                      accessibilityState={{ selected: cell.date === today }}
                      onPress={() => {
                        setPicked(cell.date);
                        setSheetDay(cell.date);
                      }}
                      style={{ flex: 1, minHeight: 56, minWidth: 0, alignItems: "center", justifyContent: "space-between", paddingVertical: space.xs, borderRadius: radius.control, backgroundColor: cell.date === today ? c.accentSoft : c.zebra, opacity: cell.inMonth ? 1 : 0.4, borderWidth: cell.date === today ? borderWidth.focus : 0, borderColor: c.accent }}
                    >
                      <AppText variant="caption" importantForAccessibility="no-hide-descendants">
                        {String(Number(cell.date.slice(8)))}
                        {food ? statusMark(cell) : ""}
                      </AppText>
                      {food ? <FoodBarMark cell={cell} /> : null}
                      <SessionDots cell={cell} />
                    </Pressable>
                  ))}
                </View>
              ))}
            </View>
          )}
          <View style={{ gap: space.xs }}>
            {statusLine ? (
              <AppText variant="caption" tone="muted" accessibilityLiveRegion="polite">
                {statusLine}
              </AppText>
            ) : null}
            {/* The food bar is drawn only in the month grid. */}
            {(view === "month" && food ? (["bar", "done", "planned"] as const) : (["done", "planned"] as const)).map((k) => (
              <AppText key={k} variant="caption" tone="muted">
                {t(`nutrition.calendar.marks.${k}`)}
              </AppText>
            ))}
            {health && view === "month" ? (
              <AppText variant="caption" tone="muted">
                {t("nutrition.calendar.legend.marks")}
              </AppText>
            ) : null}
            {data.weeks.flat().some((x) => x.races.length > 0) ? (
              <AppText variant="caption" tone="muted">
                {`⚑ ${t("nutrition.calendar.marks.race")}`}
              </AppText>
            ) : null}
          </View>
        </Card>
        </View>
      )}

      <BottomSheet visible={sheetCell !== null} onClose={() => setSheetDay(null)} closeLabel={t("nutrition.calendar.closeDay")} title={sheetDay ? formatDayLabel(sheetDay, "weekdayDate") : undefined} minHeight={260}>
        {sheetCell && sheetDay ? (
          <>
            <AppText variant="title">{formatDayLabel(sheetDay, "weekdayDate")}</AppText>
            <DayStatusStrip cell={sheetCell} health={health === true} food={food} />
            <View style={{ gap: space.xs }}>
              {dayLines(sheetCell, health === true, food).map((line) => (
                <AppText key={line}>{line}</AppText>
              ))}
            </View>
            <StrengthDayLinks day={sheetDay} onOpen={() => setSheetDay(null)} />
            {health === true && sheetDay <= today ? <DayBody key={sheetDay} day={sheetDay} onSaved={() => void refresh()} /> : null}
            {food || isModuleVisible(modules, "nutrition") ? (
              <>
                {food ? null : <AppText tone="muted">{t("nutrition.calendar.foodOff")}</AppText>}
                <Button
                  label={t(food ? "nutrition.calendar.openDay" : "nutrition.calendar.foodOffAction")}
                  variant={food ? "primary" : "secondary"}
                  onPress={() => {
                    setSheetDay(null);
                    router.push({ pathname: "/zywienie", params: { day: sheetDay } });
                  }}
                />
              </>
            ) : null}
            <Button variant="secondary" label={t("nutrition.calendar.closeDay")} onPress={() => setSheetDay(null)} />
          </>
        ) : null}
      </BottomSheet>
    </Screen>
  );
}
