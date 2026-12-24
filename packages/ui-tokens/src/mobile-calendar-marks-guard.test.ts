import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { t } from "./i18n";

// Phone calendar cells carry the same marks as the web ones (#2311): neutral cell, food share, one mark per kind of training.
const dir = join(__dirname, "../../../apps/mobile/src/components/calendar");
const screen = readFileSync(join(dir, "CalendarScreen.tsx"), "utf8");
const marks = readFileSync(join(dir, "DayMarks.tsx"), "utf8");

describe("phone calendar marks (#2311)", () => {
  it("cells are neutral: no red/yellow/green status backgrounds", () => {
    expect(screen).not.toMatch(/okSoft|warnSoft|badSoft/);
  });
  it("month cells and week rows use the shared marks from core", () => {
    expect(screen).toContain("<FoodBarMark");
    expect(screen.match(/<SessionDots/g)?.length).toBe(2);
    expect(marks).toContain('from "@wydolni/core/day-status"');
    expect(marks).toContain("run:");
  });
  it("the legend explains the bar and the marks", () => {
    expect(t("nutrition.calendar.marks.bar")).toMatch(/Pasek/);
    expect(t("nutrition.calendar.marks.done")).toBeTruthy();
  });
});
