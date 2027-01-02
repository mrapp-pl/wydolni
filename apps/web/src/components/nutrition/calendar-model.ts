"use client";

import { useEffect, useState } from "react";
import { type CalendarDayDetail, loadCalendarDay } from "@wydolni/data/calendar-day-load";
import { loadMonth } from "@wydolni/data/nutrition-calendar-load";
import type { NutritionCalendarMonth } from "@wydolni/core/nutrition-calendar";
import { useStrengthOn } from "@/lib/coaching";
import type { Repos } from "./model";

/** Month data + retry; `data` is null while loading, when the month changes or after a failed load (`error`). */
export function useMonthData(repos: Repos, month: string | null, health: boolean | null, today: string | null, food = true) {
  const [state, setState] = useState<{ month: string; data: NutritionCalendarMonth | null; failed: boolean } | null>(null);
  const [version, setVersion] = useState(0);
  // Strength module on: the day targets in the month include the session minutes, as on the day screen (#2103).
  const strengthOn = useStrengthOn();
  useEffect(() => {
    if (!month || health === null) return;
    let cancelled = false;
    void loadMonth(repos, month, health, today, strengthOn, food).then(
      (data) => {
        if (!cancelled) setState({ month, data, failed: false });
      },
      () => {
        // A failed reload (after a save in the day sheet) keeps the month already on screen.
        if (!cancelled) setState((prev) => (prev?.month === month && prev.data ? prev : { month, data: null, failed: true }));
      },
    );
    return () => {
      cancelled = true;
    };
  }, [repos, month, health, today, version, strengthOn, food]);
  const current = state && state.month === month ? state : null;
  const retry = () => {
    setState(null);
    setVersion((v) => v + 1);
  };
  /** Reads the month again without clearing it (after a save). */
  const reload = () => setVersion((v) => v + 1);
  return { data: current?.data ?? null, error: current?.failed ?? false, retry, reload };
}

/** What the day sheet shows beyond the calendar cell; read only when a sheet opens. `data` keeps its value during a reload. */
export function useCalendarDay(repos: Repos, day: string, health: boolean, food = true) {
  const [data, setData] = useState<CalendarDayDetail | null>(null);
  const [error, setError] = useState(false);
  const [version, setVersion] = useState(0);
  useEffect(() => {
    let cancelled = false;
    void loadCalendarDay(repos, day, health, food).then(
      (next) => {
        if (cancelled) return;
        setData(next);
        setError(false);
      },
      () => {
        if (!cancelled) setError(true);
      },
    );
    return () => {
      cancelled = true;
    };
  }, [repos, day, health, version]);
  const reload = () => {
    setError(false);
    setVersion((v) => v + 1);
  };
  /** Puts the weight and sleep just saved on the sheet at once; the next read only confirms them. */
  const showBody = (body: NonNullable<CalendarDayDetail["body"]>) => setData((d) => (d?.day === day ? { ...d, body } : d));
  return { data: data?.day === day ? data : null, error, reload, showBody };
}
