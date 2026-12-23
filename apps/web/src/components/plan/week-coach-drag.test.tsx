// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ExecutedDay, PlanDayRow } from "@wydolni/data/plan";
import { LOCAL_USER_ID } from "@wydolni/data";
import { WeekView } from "./PlanView";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const COACH = "22222222-2222-4222-8222-222222222222";
const row = (id: string, day: string, over: Partial<PlanDayRow> = {}) =>
  ({
    id, day, position: 0, status: "planned", race_id: null, catalog_unit_id: null, title: "Bieg", planned_distance_m: 8000, planned_duration_s: null,
    intensity: null, phase: null, athlete_note: null, coach_note: null, description: null, hr_limit: null, created_by: LOCAL_USER_ID, updated_by: LOCAL_USER_ID, ...over,
  }) as unknown as PlanDayRow;

let root: ReturnType<typeof createRoot> | null = null;
afterEach(() => {
  act(() => root?.unmount());
  document.body.innerHTML = "";
});

/** The week of 7 December 2026, seen on its Monday. */
function render(days: PlanDayRow[], over: { trainedDates?: string[]; executed?: ExecutedDay[] } = {}) {
  const host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  const data = { athlete: { level: null, zones: { t10k: null, hr: null } }, races: [], days, executed: [], trainedDates: [], ...over, from: "2026-12-07", to: "2026-12-13", hasAnyPlan: true };
  const props = { data, today: "2026-12-07", startDay: null, onChanged: vi.fn() } as unknown as Parameters<typeof WeekView>[0];
  act(() => root!.render(<WeekView {...props} />));
  const cell = (day: string) => host.querySelector<HTMLElement>(`[data-drag-day="${day}"]`)!;
  document.elementFromPoint = () => cell("2026-12-11");
  const fire = (type: string, x: number, target: EventTarget) =>
    act(() => void target.dispatchEvent(Object.assign(new MouseEvent(type, { bubbles: true, clientX: x, button: 0 }), { pointerId: 1, pointerType: "mouse", isPrimary: true })));
  /** Drags from a day and tells whether a session was picked up (the free days get outlined). */
  const picksUp = (day: string) => {
    fire("pointerdown", 0, cell(day));
    fire("pointermove", 50, window);
    const lifted = cell("2026-12-11").className.includes("outline-accent");
    act(() => void window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" })));
    return lifted;
  };
  return { host, picksUp };
}

describe("WeekView — a coach's session", () => {
  it("is not picked up by a drag, also after the athlete moved it; the athlete's own one is", () => {
    const { picksUp } = render([
      row("own", "2026-12-07"),
      row("coach", "2026-12-08", { created_by: COACH, updated_by: COACH }),
      row("moved", "2026-12-09", { created_by: COACH, updated_by: LOCAL_USER_ID }),
    ]);
    expect(picksUp("2026-12-07")).toBe(true);
    expect(picksUp("2026-12-08")).toBe(false);
    expect(picksUp("2026-12-09")).toBe(false);
  });

  it("can still be moved with the buttons, with a line about the coach instead of the drag hint", () => {
    const { host } = render([row("moved", "2026-12-07", { created_by: COACH, updated_by: LOCAL_USER_ID })]);
    expect(host.querySelectorAll('[aria-label="Przenieś na inny dzień"] button').length).toBeGreaterThan(0);
    expect(host.textContent).toContain("Daj mu znać, jeśli go przenosisz.");
    expect(host.textContent).not.toContain("przeciągając");
  });
});

describe("WeekView — names of the day buttons (WCAG 2.5.3) and a day with another training", () => {
  const button = (host: HTMLElement, day: string) => host.querySelector<HTMLButtonElement>(`[data-drag-day="${day}"]`)!;

  it("has no aria-label that could differ from the visible text; the long date and status follow it", () => {
    const { host } = render([row("own", "2026-12-08", { status: "done" })]);
    for (const b of host.querySelectorAll("[data-drag-day]")) expect(b.hasAttribute("aria-label")).toBe(false);
    expect(button(host, "2026-12-08").textContent).toMatch(/^wt 8/);
    expect(button(host, "2026-12-08").querySelector(".sr-only")?.textContent).toBe("; wtorek 8 grudnia; Bieg 8 km, Zrobione");
  });

  it("a finished strength session on a day without a run is not a free day", () => {
    const { host } = render([row("own", "2026-12-08")], { trainedDates: ["2026-12-07"] });
    expect(button(host, "2026-12-07").textContent).toContain("Trening zrobiony");
    expect(button(host, "2026-12-07").textContent).not.toContain("Wolne");
    expect(button(host, "2026-12-09").textContent).toContain("Wolne");
    // the panel of the selected day (today) says the same
    expect([...host.querySelectorAll("p")].some((p) => p.textContent === "Trening zrobiony")).toBe(true);
  });

  it("a run without a plan: the panel gives its kilometres, not \"free\"", () => {
    const { host } = render([], { trainedDates: ["2026-12-07"], executed: [{ date: "2026-12-07", distanceKm: 5, durationS: 1800, count: 1, planDayIds: [] }] });
    const panel = [...host.querySelectorAll("p")].find((p) => p.textContent?.includes("5 km"));
    expect(panel?.textContent).not.toContain("Wolne");
  });
});
