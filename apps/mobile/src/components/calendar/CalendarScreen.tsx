// Calendar tab on the phone: week list by default, month grid on tap, day sheet as a bottom sheet.
// Same day model as the web calendar (`nutritionCalendarMonth` via the shared `loadMonth`); no numbers are computed here.

import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { PanResponder, Pressable, View } from "react-native";
import { addMonths, formatDayLabel, formatMonthLabel, startOfMonth, weekRangeLabels } from "@wydolni/core/calendar";
import { isHorizontalDrag, showTodayButton, swipeStep } from "@wydolni/core/calendar-nav";
import { addDays, localDay } from "@wydolni/core/local-day";
import { type NutritionCalendarCell, type NutritionCalendarMonth, calendarWeekOf, calendarWeekSummary, statusMark } from "@wydolni/core/nutrition-calendar";
import { createNutritionRepo } from "@wydolni/data/nutrition";
import { loadMonth } from "@wydolni/data/nutrition-calendar-load";
import { createWellnessRepo } from "@wydolni/data/wellness";
import { borderWidth, layout, radius, space } from "@wydolni/ui-tokens";
import { t } from "@wydolni/ui-tokens/i18n";
import { StrengthDayLinks } from "@/components/strength/StrengthDayLinks";
import { ConsentGate } from "@/components/legal/ConsentGate";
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
import { cellLabel, dayLines, weekRow, weekRowLabel } from "./calendarText";

const WEEKDAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const;

type View_ = "week" | "month";

function useMonth(month: string, health: boolean | null, today: string) {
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
    loadMonth(repos, month, health, today, strengthOn).then(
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
  }, [repos, month, health, today, version, strengthOn]);
  /** Pull-to-refresh: reloads the month; on error the old data stays and only `refreshFailed` is set. */
  const refresh = useCallback(async () => {
    if (health === null) return;
    setRefreshing(true);
    try {
      const data = await loadMonth(repos, month, health, today, strengthOn);
      setRefreshFailed(false);
      setState({ month, data, failed: false, updatedAt: Date.now() });
    } catch {
      setRefreshFailed(true);
    } finally {
      setRefreshing(false);
    }
  }, [repos, month, health, today, strengthOn]);
  const current = state && state.month === month ? state : null;
  return { data: current?.data ?? null, failed: current?.failed ?? false, updatedAt: current?.updatedAt ?? null, refreshing, refreshFailed, refresh, retry: () => { setState(null); setVersion((v) => v + 1); } };
}

function weekLabel(week: NutritionCalendarCell[] | null): string {
  const range = weekRangeLabels(week);
  return range ? t("nutrition.calendar.weekRange", range) : "";
}

export function CalendarScreen() {
  return (
    <ConsentGate purpose="nutrition_data" screen>
      <CalendarBody />
    </ConsentGate>
  );
}

function CalendarBody() {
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
  const { data, failed, retry, refresh, refreshing, refreshFailed, updatedAt } = useMonth(startOfMonth(focus), health, today);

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
        shown.loggedDays === 0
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
          <AppText tone="muted" accessibilityLiveRegion="polite">
            {statusLine}
          </AppText>
          {view === "week" ? (
            <View accessibilityRole="list" accessibilityLabel={label} style={{ gap: space.xs }}>
              {(week ?? []).map((cell) => {
                const row = weekRow(cell, health === true, today);
                return (
                  <Pressable
                    key={cell.date}
                    accessibilityRole="button"
                    accessibilityLabel={weekRowLabel(cell, health === true)}
                    accessibilityState={{ selected: cell.date === today }}
                    onPress={() => setSheetDay(cell.date)}
                    style={{ minHeight: layout.touch }}
                  >
                    {/* The layout sits on a View: a row that must hold on the web build too, not only on a device. */}
                    <View style={{ minHeight: layout.touch, paddingHorizontal: space.sm, paddingVertical: space.xs, borderRadius: radius.control, backgroundColor: c.lane, borderWidth: cell.date === today ? borderWidth.focus : 0, borderColor: c.accent, flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: space.sm }}>
                      <AppText variant="label" style={{ minWidth: layout.touch + space.md }}>
                        {formatDayLabel(cell.date, { weekday: "short", day: "numeric" })}
                      </AppText>
                      {/* A basis, not flex: 1 — with large text the two lines move under the date instead of being squeezed. */}
                      <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: layout.touch * 4 }}>
                        <AppText variant="label">{row.title}</AppText>
                        {row.detail ? (
                          <AppText variant="caption" tone="muted">
                            {row.detail}
                          </AppText>
                        ) : null}
                      </View>
                      <SessionDots cell={cell} />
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
                      accessibilityLabel={cellLabel(cell, health === true)}
                      accessibilityState={{ selected: cell.date === today }}
                      onPress={() => {
                        setPicked(cell.date);
                        setSheetDay(cell.date);
                      }}
                      style={{ flex: 1, minHeight: 56, minWidth: 0, alignItems: "center", justifyContent: "space-between", paddingVertical: space.xs, borderRadius: radius.control, backgroundColor: c.lane, opacity: cell.inMonth ? 1 : 0.4, borderWidth: cell.date === today ? borderWidth.focus : 0, borderColor: c.accent }}
                    >
                      <AppText variant="caption" importantForAccessibility="no-hide-descendants">
                        {String(Number(cell.date.slice(8)))}
                        {statusMark(cell)}
                      </AppText>
                      <FoodBarMark cell={cell} />
                      <SessionDots cell={cell} />
                    </Pressable>
                  ))}
                </View>
              ))}
            </View>
          )}
          <View style={{ gap: space.xs }}>
            {/* The food bar is drawn only in the month grid. */}
            {(view === "month" ? (["bar", "done", "planned"] as const) : (["done", "planned"] as const)).map((k) => (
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
            <DayStatusStrip cell={sheetCell} health={health === true} />
            <View style={{ gap: space.xs }}>
              {dayLines(sheetCell, health === true).map((line) => (
                <AppText key={line}>{line}</AppText>
              ))}
            </View>
            <StrengthDayLinks day={sheetDay} onOpen={() => setSheetDay(null)} />
            {health === true && sheetDay <= today ? <DayBody key={sheetDay} day={sheetDay} onSaved={() => void refresh()} /> : null}
            <Button
              label={t("nutrition.calendar.openDay")}
              onPress={() => {
                setSheetDay(null);
                router.push({ pathname: "/zywienie", params: { day: sheetDay } });
              }}
            />
            <Button variant="secondary" label={t("nutrition.calendar.closeDay")} onPress={() => setSheetDay(null)} />
          </>
        ) : null}
      </BottomSheet>
    </Screen>
  );
}
