"use client";

import { useEffect, useState } from "react";
import { loadMonth } from "@wydolni/data/nutrition-calendar-load";
import type { NutritionCalendarMonth } from "@wydolni/core/nutrition-calendar";
import type { Repos } from "./model";

/** Month data + retry; `data` is null while loading, when the month changes or after a failed load (`error`). */
export function useMonthData(repos: Repos, month: string | null, health: boolean | null, today: string | null, reloadKey = 0) {
  const [state, setState] = useState<{ month: string; data: NutritionCalendarMonth | null; failed: boolean } | null>(null);
  const [version, setVersion] = useState(0);
  useEffect(() => {
    if (!month || health === null) return;
    let cancelled = false;
    void loadMonth(repos, month, health, today).then(
      (data) => {
        if (!cancelled) setState({ month, data, failed: false });
      },
      () => {
        if (!cancelled) setState({ month, data: null, failed: true });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [repos, month, health, today, version, reloadKey]);
  const current = state && state.month === month ? state : null;
  const retry = () => {
    setState(null);
    setVersion((v) => v + 1);
  };
  return { data: current?.data ?? null, error: current?.failed ?? false, retry };
}
