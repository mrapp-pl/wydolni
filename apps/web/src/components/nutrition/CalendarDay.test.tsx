// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { NutritionCalendarCell } from "@wydolni/core/nutrition-calendar";
import { memoryStore } from "@wydolni/data";
import { createActivitiesRepo } from "@wydolni/data/activities";
import { createPlanRepo } from "@wydolni/data/plan";
import { nutritionReposFor } from "./model";

vi.mock("@/components/strength/StrengthDayLinks", () => ({ StrengthDayLinks: () => null }));

import { CalendarDay } from "./CalendarDay";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const DAY = "2026-12-02";
const cell = (over: Partial<NutritionCalendarCell> = {}): NutritionCalendarCell => ({
  date: DAY, inMonth: true, logged: false, completeness: "empty", eatenKcal: 0, targetKcal: null, open: false, status: null, ratio: null, trained: false,
  training: null, weightKg: null, sleepLogged: false, plannedTitle: null, plannedDistanceM: null, races: [], keyDayCarbs: null, raceWeekCarbs: null, ...over,
});

let store = memoryStore();
let root: ReturnType<typeof createRoot> | null = null;
beforeEach(() => {
  store = memoryStore();
});
afterEach(() => {
  act(() => root?.unmount());
  document.body.innerHTML = "";
});

const settle = () => act(() => new Promise<void>((done) => setTimeout(done, 30)));

async function open(props: { health?: boolean; today?: string; cell?: NutritionCalendarCell } = {}) {
  const host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  const repos = nutritionReposFor(store);
  const onChanged = vi.fn();
  act(() => root!.render(<CalendarDay cell={props.cell ?? cell()} repos={repos} health={props.health ?? true} today={props.today ?? "2026-12-10"} onChanged={onChanged} />));
  await settle();
  return { host, repos, onChanged };
}

const button = (host: HTMLElement, text: string) => [...host.querySelectorAll("button")].find((b) => b.textContent === text)!;
const inputs = (host: HTMLElement) => [...host.querySelectorAll("input")] as [HTMLInputElement, HTMLInputElement];
function type(el: HTMLInputElement, value: string) {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(el, value);
  act(() => void el.dispatchEvent(new Event("input", { bubbles: true })));
}
const submit = async (host: HTMLElement) => {
  act(() => host.querySelector("form")!.requestSubmit());
  await settle();
};

describe("CalendarDay training and food", () => {
  it("shows the planned session with the coach's note and links the done one", async () => {
    const row = await createPlanRepo(store).add({ day: DAY, title: "Bieg progowy", distanceKm: 10 });
    await createPlanRepo(store).days.update(row.id, { coach_note: "Równo, bez ścigania" });
    const done = await createActivitiesRepo(store).addManual({ started_at: `${DAY}T06:00:00Z`, local_date: DAY, sport: "run", title: "Rano", duration_s: 3000, distance_m: 10000 });
    const { host } = await open();
    expect(host.textContent).toContain("Bieg progowy · 10 km");
    expect(host.textContent).toContain("Równo, bez ścigania");
    expect(host.querySelector(`a[href="/app/dziennik/${done.id}"]`)?.textContent).toContain("Rano");
    expect(host.querySelector(`a[href="/app/plan?dzien=${DAY}"]`)).not.toBeNull();
    expect(host.querySelector(`a[href="/app/dziennik#dodaj=${DAY}"]`)).not.toBeNull();
  });

  it("marks a session done in another form as done, like its badge says", async () => {
    const plan = createPlanRepo(store);
    const row = await plan.add({ day: DAY, title: "Bieg progowy", distanceKm: 10 });
    await plan.setStatus(row.id, "changed");
    const { host } = await open();
    expect(host.textContent).toContain("Zmienione");
    expect(host.querySelector('[data-session="run-done"]')).not.toBeNull();
    expect(host.querySelector('[data-session="run-planned"]')).toBeNull();
  });

  it("sums the meals of the day", async () => {
    await nutritionReposFor(store).nutrition.addMeal({ day: DAY, meal_type: "lunch", name: "Obiad", kcal: 700, protein_g: 40, carbs_g: 80, fat_g: 20 });
    const { host } = await open({ cell: cell({ logged: true, completeness: "likely", eatenKcal: 700, targetKcal: 2400, ratio: 0.29 }) });
    expect(host.textContent).toContain("700 kcal");
    expect(host.textContent).toContain("B 40 g · W 80 g · T 20 g");
  });
});

describe("CalendarDay weight and sleep (#1299)", () => {
  it("saves both, reloads the calendar and returns the focus to the button", async () => {
    const { host, repos, onChanged } = await open();
    act(() => button(host, "Wpisz wagę i sen").click());
    const [weight, sleep] = inputs(host);
    expect(document.activeElement).toBe(weight);
    type(weight, "70,4");
    type(sleep, "7:30");
    await submit(host);
    expect(await repos.wellness.getDay(DAY)).toMatchObject({ weight_kg: 70.4, sleep_minutes: 450 });
    expect(onChanged).toHaveBeenCalledTimes(1);
    expect(host.textContent).toContain("Waga: 70,4 kg");
    expect(host.textContent).toContain("Sen: 7 h 30 min");
    expect(document.activeElement).toBe(button(host, "Zmień wagę i sen"));
  });

  it("starts from the saved values; an emptied field clears only that value", async () => {
    await nutritionReposFor(store).wellness.saveDay(DAY, { weight_kg: 70.4, sleep_minutes: 431, resting_hr: 48 });
    const { host, repos } = await open();
    act(() => button(host, "Zmień wagę i sen").click());
    const [weight, sleep] = inputs(host);
    expect([weight.value, sleep.value]).toEqual(["70,4", "7:11"]);
    type(weight, "");
    await submit(host);
    expect(await repos.wellness.getDay(DAY)).toMatchObject({ weight_kg: null, sleep_minutes: 431, resting_hr: 48 });
  });

  it.each([
    ["fails", () => Promise.reject(new Error("offline"))],
    ["has not answered yet", () => new Promise<never>(() => {})],
  ])("shows the saved values when the read after the save %s", async (_, read) => {
    await nutritionReposFor(store).wellness.saveDay(DAY, { weight_kg: 70.4, sleep_minutes: 431 });
    const { host, repos } = await open({
      cell: cell({ usual: [{ key: "weight", state: "ok", value: 70.4, usual: 70.1, diff: 0.3, direction: "above" }, { key: "rhr", state: "ok", value: 48, usual: 50, diff: 2, direction: "below" }] }),
    });
    expect(host.textContent).toContain("Waga: 70,4 kg, zwykle 70,1 kg");
    vi.spyOn(repos.wellness, "range").mockImplementation(read);
    act(() => button(host, "Zmień wagę i sen").click());
    type(inputs(host)[0], "71,2");
    type(inputs(host)[1], "");
    await submit(host);
    expect(host.textContent).toContain("Zapisano.");
    // The month's cell is still the old one: the line takes the saved value and keeps the usual one.
    expect(host.textContent).toContain("Waga: 71,2 kg, zwykle 70,1 kg");
    expect(host.textContent).not.toContain("70,4");
    expect(host.textContent).not.toContain("Sen:");
    expect(host.textContent).toContain("Tętno spoczynkowe: 48 bpm, zwykle 50 bpm");
    act(() => button(host, "Zmień wagę i sen").click());
    expect(inputs(host).map((i) => i.value)).toEqual(["71,2", ""]);
  });

  it("a cleared weight leaves the line with the usual one too", async () => {
    await nutritionReposFor(store).wellness.saveDay(DAY, { weight_kg: 70.4 });
    const { host } = await open({ cell: cell({ usual: [{ key: "weight", state: "ok", value: 70.4, usual: 70.1, diff: 0.3, direction: "above" }] }) });
    act(() => button(host, "Zmień wagę i sen").click());
    type(inputs(host)[0], "");
    await submit(host);
    expect(host.textContent).not.toContain("Waga:");
    expect(button(host, "Wpisz wagę i sen")).toBeTruthy();
  });

  it("explains a wrong value, moves the focus to it and saves nothing", async () => {
    const { host, repos } = await open();
    act(() => button(host, "Wpisz wagę i sen").click());
    type(inputs(host)[1], "30");
    await submit(host);
    expect(host.querySelector('[role="alert"]')?.textContent).toContain("od 0 do 24 godzin");
    expect(document.activeElement).toBe(inputs(host)[1]);
    expect(await repos.wellness.getDay(DAY)).toBeNull();
  });

  it("is absent without the health-data consent and on a future day", async () => {
    expect((await open({ health: false })).host.textContent).not.toContain("Waga i sen");
    act(() => root?.unmount());
    expect((await open({ today: "2026-12-01" })).host.textContent).not.toContain("Waga i sen");
  });
});
