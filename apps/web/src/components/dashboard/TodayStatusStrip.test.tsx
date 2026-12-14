import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { NutritionCalendarCell } from "@wydolni/core/nutrition-calendar";

const cell = { date: "2026-12-14", logged: true, completeness: "partial", training: "planned", weightKg: null, sleepLogged: false } as unknown as NutritionCalendarCell;
const hook = vi.hoisted(() => ({ data: null as unknown }));
vi.mock("@/components/nutrition/calendar-model", () => ({ useMonthData: () => ({ data: hook.data, error: false, retry: () => {} }) }));
import { TodayStatusStrip } from "./TodayStatusStrip";

const repos = {} as never;

describe("TodayStatusStrip (#1858)", () => {
  it("shows a skeleton while the month loads", () => {
    hook.data = null;
    const html = renderToStaticMarkup(<TodayStatusStrip repos={repos} today="2026-12-14" health={false} />);
    expect(html).not.toContain("Jedzenie");
    expect(html).toContain("animate-pulse");
  });
  it("shows food and training with words and shapes, no health items without consent", () => {
    hook.data = { weeks: [[cell]] };
    const html = renderToStaticMarkup(<TodayStatusStrip repos={repos} today="2026-12-14" health={false} />);
    expect(html).toContain("Jedzenie: częściowo");
    expect(html).toContain("Trening: zaplanowany");
    expect(html).toContain("◐");
    expect(html).not.toContain("Waga");
    expect(html).not.toContain("Sen:");
  });
  it("adds weight and sleep with health consent", () => {
    hook.data = { weeks: [[cell]] };
    const html = renderToStaticMarkup(<TodayStatusStrip repos={repos} today="2026-12-14" health />);
    expect(html).toContain("Waga: brak");
    expect(html).toContain("Sen: brak");
  });
});
