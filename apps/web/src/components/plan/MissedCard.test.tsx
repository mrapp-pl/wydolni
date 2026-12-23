// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { memoryStore } from "@wydolni/data";
import { createPlanRepo } from "@wydolni/data/plan";
import { createRacesRepo } from "@wydolni/data/races";

const holder = vi.hoisted(() => ({ repos: null as unknown }));
vi.mock("./data", () => ({ repos: () => holder.repos }));

import { MissedCard } from "./MissedCard";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

// Monday 7 December: a missed session; today is Wednesday.
const TODAY = "2026-12-09";
let plan: ReturnType<typeof createPlanRepo>;
let races: ReturnType<typeof createRacesRepo>;

beforeEach(async () => {
  window.localStorage.clear();
  const store = memoryStore();
  plan = createPlanRepo(store);
  races = createRacesRepo(store);
  holder.repos = { plan, races };
  await plan.replacePlanned("2026-12-07", "2026-12-13", [{ day: "2026-12-07", unit: "P1", title: "Bieg progowy", distanceKm: 10, durationS: 0, phase: "B" }]);
});
afterEach(() => {
  document.body.innerHTML = "";
});

const settle = () => act(async () => new Promise((r) => setTimeout(r, 20)));
async function render(onVisible?: (v: boolean) => void, notToday = false) {
  const host = document.createElement("div");
  document.body.append(host);
  await act(async () => createRoot(host).render(<MissedCard today={TODAY} notToday={notToday} onApplied={() => undefined} onVisible={onVisible} />));
  await settle();
  return host;
}
const button = (host: HTMLElement, text: string) => [...host.querySelectorAll("button")].find((b) => b.textContent === text);
async function press(host: HTMLElement, text: string) {
  await act(async () => button(host, text)!.click());
  await settle();
}
const day = async () => (await plan.all())[0]!;

describe("MissedCard (#2313)", () => {
  it("moves the session with one tap and undoes it", async () => {
    const seen: boolean[] = [];
    const host = await render((v) => seen.push(v));
    expect(host.textContent).toContain("nie ma wpisu");
    await press(host, "Przenieś na dziś");
    expect((await day()).day).toBe(TODAY);
    expect(host.textContent).toContain("Przeniesiono na dziś.");
    expect(seen.at(-1)).toBe(false);
    await press(host, "Cofnij");
    expect(await day()).toMatchObject({ day: "2026-12-07", athlete_note: null });
  });

  it("'Zostaw' changes nothing in the plan and is remembered", async () => {
    const before = await day();
    const host = await render();
    await press(host, "Zostaw");
    expect(host.textContent).toBe("");
    expect(await day()).toEqual(before);
    expect((await render()).textContent).toBe("");
  });

  it("proposes a day from tomorrow when the screen advises rest today", async () => {
    const host = await render(undefined, true);
    expect(button(host, "Przenieś na dziś")).toBeUndefined();
    expect(button(host, "Przenieś na czw. 10 grudnia")).toBeDefined();
  });

  it("a race the runner did not start does not block the move", async () => {
    const race = await races.add({ name: "Bieg testowy", raceDate: "2026-12-13", distanceKm: 10, priority: "B" });
    await races.races.update(race.id, { status: "dns" });
    expect(button(await render(), "Przenieś na dziś")).toBeDefined();
  });

  it("says the week can go on when a race is close", async () => {
    await races.add({ name: "Bieg testowy", raceDate: "2026-12-13", distanceKm: 10, priority: "B" });
    const host = await render();
    expect(host.textContent).toContain("tydzień może iść dalej bez niego");
    expect(button(host, "OK")).toBeDefined();
    expect(host.textContent).not.toContain("Przenieś");
  });

  it("a coach's session is not moved: only a day to ask the coach about", async () => {
    vi.spyOn(plan, "listRange").mockResolvedValue([{ ...(await day()), created_by: "00000000-0000-4000-8000-0000000000c0" }]);
    const host = await render();
    expect(host.textContent).toContain("zapytaj, co dalej. Wolny dzień: dziś");
    expect(host.textContent).not.toContain("Przenieś");
  });

  it("a session that was done is ticked from here", async () => {
    const host = await render();
    await press(host, "Jest zrobiony");
    expect((await day()).status).toBe("done");
    expect(host.textContent).toContain("Zaznaczono w planie jako zrobiony.");
  });
});
