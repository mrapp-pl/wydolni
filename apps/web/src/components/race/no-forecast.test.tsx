// @vitest-environment jsdom
// Owner decision of 22.12.2026: the signed-in panel shows no forecast of a race time, only facts and the runner's own
// target. The store below holds everything a forecast used to need: a base result in the profile, forecasts saved with
// the races and enough runs in the journal.
import { act, type ReactElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { addDays, todayLocal } from "@wydolni/core/calendar";
import type { GrantedConsents } from "@wydolni/core/consent-scope";
import { memoryStore, type KeyValueStore } from "@wydolni/data";
import { createActivitiesRepo } from "@wydolni/data/activities";
import { createGoalsRepo } from "@wydolni/data/goals";
import { createProfileRepo } from "@wydolni/data/profile";
import { createRacesRepo, readPacing, type RaceInput } from "@wydolni/data/races";
import { buildTiles, loadDashboard } from "@/components/dashboard/model";
import { loadGoals } from "@/components/goals/model";
import { SimpleGoals } from "@/components/goals/SimpleGoals";
import { RacesView } from "@/components/plan/RacesView";
import { raceEvent } from "./ical";
import { RaceHub } from "./RaceHub";

const state = vi.hoisted(() => ({ store: null as unknown }));
vi.mock("@/lib/data", () => ({ getStore: () => state.store }));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const today = todayLocal();
const FORECAST = /prognoz|kalibrac|widełk|w zasięgu|czy cel jest realny|próba generalna/i;
const GRANTED = { health_data: true, nutrition_data: true } as GrantedConsents;

// One store for the whole file: the screens keep the first store they get, so it is emptied between tests, not replaced.
const store: KeyValueStore = memoryStore();
state.store = store;
const races = () => createRacesRepo(store);

async function addRace(input: Partial<RaceInput> = {}) {
  return races().add({
    name: "Dycha Testowa",
    raceDate: addDays(today, 12),
    distanceKm: 10,
    priority: "A",
    predictedTimeS: 2511,
    pacing: { prediction: { fast: 2500, slow: 2522 }, basis: { distanceKm: 10, timeS: 2511 } },
    ...input,
  });
}

async function render(element: ReactElement) {
  const host = document.createElement("div");
  document.body.append(host);
  await act(async () => createRoot(host).render(element));
  await vi.waitFor(async () => {
    await act(async () => new Promise((r) => setTimeout(r, 0)));
    if (host.querySelector("[aria-busy='true']") || host.textContent === "") throw new Error("still loading");
  }, { timeout: 4000 });
  return host;
}

async function type(input: HTMLInputElement, value: string) {
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}
const button = (host: HTMLElement, text: string) => [...host.querySelectorAll("button")].find((b) => b.textContent === text)!;
const field = (host: HTMLElement, label: string) =>
  document.getElementById([...host.querySelectorAll("label")].find((l) => l.textContent?.startsWith(label))!.htmlFor) as HTMLInputElement;
async function click(el: HTMLElement) {
  await act(async () => {
    el.click();
    await new Promise((r) => setTimeout(r, 20));
  });
}

beforeEach(async () => {
  for (const key of await store.getAllKeys!()) await store.removeItem(key);
  await createProfileRepo(store).addVersion({ validFrom: addDays(today, -30), source: "race", paceZones: { basis: { kind: "10k", timeSeconds: 2511 }, t10k: 251.1 } });
  const activities = createActivitiesRepo(store);
  for (const offset of [-20, -12, -5]) {
    const day = addDays(today, offset);
    await activities.addManual({ started_at: `${day}T07:00:00.000Z`, local_date: day, sport: "run", title: "Bieg", duration_s: 3000, distance_m: 10_000 });
  }
});
afterEach(() => {
  document.body.innerHTML = "";
});

describe("Starty", () => {
  const view = async () => {
    return render(<RacesView />);
  };

  it("without a target asks for one and offers no pacing plan", async () => {
    await addRace();
    const host = await view();
    expect(host.textContent).toContain("Wpisz czas docelowy");
    expect(button(host, "Plan tempa")).toBeUndefined();
    expect(host.textContent).not.toMatch(FORECAST);
    expect(host.textContent).not.toMatch(/41:[45]\d|42:0\d/);
  });

  it("computes the pacing plan from the typed target", async () => {
    await addRace({ goalTimeS: 2700 });
    const host = await view();
    await click(button(host, "Plan tempa"));
    expect(host.textContent).toContain("Czas planu: 45:00 (4:30/km).");
    expect(host.textContent).not.toMatch(FORECAST);
  });

  it.each([
    [2700, 2640, "Szybciej od celu o 1:00"],
    [2700, 2700, "Równo z celem"],
    [2700, 2745, "Wolniej od celu o 0:45"],
  ])("compares the result with the runner's target (%i s vs %i s)", async (goalTimeS, officialTimeS, text) => {
    const race = await addRace({ goalTimeS, raceDate: addDays(today, -3) });
    await races().setResult(race.id, { officialTimeS });
    const host = await view();
    expect(host.textContent).toContain(text);
    expect(host.textContent).not.toMatch(FORECAST);
  });

  it("shows the plain result when there was no target", async () => {
    const race = await addRace({ raceDate: addDays(today, -3) });
    await races().setResult(race.id, { officialTimeS: 2640 });
    const host = await view();
    expect(host.textContent).toContain("Wynik: 44:00");
    expect(host.textContent).not.toMatch(/od celu|z celem|Wpisz czas docelowy/);
    expect(host.textContent).not.toMatch(FORECAST);
  });

  it("saving the form writes no new forecast and keeps the stored one, unless the distance changes", async () => {
    const race = await addRace({ goalTimeS: 2700 });
    const host = await view();
    await click(button(host, "Edytuj"));
    await type(field(host, "Miejsce"), "Miasto");
    await click(button(host, "Zapisz start"));
    let saved = (await races().get(race.id))!;
    expect(saved).toMatchObject({ location: "Miasto", goal_time_s: 2700, predicted_time_s: 2511 });
    expect(readPacing(saved.pacing_plan).prediction).toEqual({ fast: 2500, slow: 2522 });

    await click(button(host, "Edytuj"));
    await act(async () => {
      const select = host.querySelector("select")!;
      select.value = "hm";
      select.dispatchEvent(new Event("change", { bubbles: true }));
    });
    await click(button(host, "Zapisz start"));
    saved = (await races().get(race.id))!;
    expect(saved).toMatchObject({ distance_m: 21097.5, predicted_time_s: null });
    expect(readPacing(saved.pacing_plan).prediction).toBeUndefined();
  });
});

describe("Starty, a goal set in Goals", () => {
  it.each([true, false])("the edit form explains a time that comes back after clearing (goal: %s)", async (withGoal) => {
    const race = await addRace({ goalTimeS: 2400 });
    if (withGoal) await createGoalsRepo(store).saveSimple({ kind: "raceTime", target: 2400, startDate: today, raceId: race.id });
    const host = await render(<RacesView />);
    await click(button(host, "Edytuj"));
    await type(field(host, "Cel (czas)"), "");
    expect(host.textContent!.includes("Puste pole przywróci 40:00 z Twojego celu.")).toBe(withGoal);
    await click(button(host, "Zapisz start"));
    expect((await races().get(race.id))!.goal_time_s).toBeNull();
    expect(host.textContent!.includes("Cel: 40:00")).toBe(withGoal);
  });
});

describe("Mój start", () => {
  const view = async (id: string) => {
    return render(<RaceHub id={id} />);
  };

  it("asks for the target, then plans pace and fuelling from it", async () => {
    const race = await addRace({ distanceKm: 21.0975 });
    const host = await view(race.id);
    expect(host.textContent).toContain("Wpisz czas, na jaki chcesz pobiec.");
    expect(host.textContent).not.toContain("Czas planu");
    expect(host.textContent).not.toContain("Cel węglowodanów");
    expect(host.textContent).not.toMatch(FORECAST);

    await type(field(host, "Cel (czas)"), "1:45:00");
    await click(button(host, "Zapisz"));
    expect((await races().get(race.id))!.goal_time_s).toBe(6300);
    expect(host.textContent).toContain("Czas planu: 1:45:00");
    expect(host.textContent).toContain("Cel węglowodanów");
    expect(host.textContent).not.toMatch(FORECAST);
  });

  it("uses the target typed in Goals and does not judge it", async () => {
    const race = await addRace();
    await createGoalsRepo(store).saveSimple({ kind: "raceTime", target: 2400, startDate: today, raceId: race.id });
    const host = await view(race.id);
    expect(field(host, "Cel (czas)").value).toBe("40:00");
    expect(host.textContent).toContain("Czas planu: 40:00");
    expect(host.textContent).not.toMatch(FORECAST);
  });

  it("clearing the target without a goal in Goals leaves the race without one", async () => {
    const race = await addRace({ goalTimeS: 2700 });
    const host = await view(race.id);
    expect(host.querySelector("a[href='/app/cele']")).toBeNull();
    await type(field(host, "Cel (czas)"), "");
    await click(button(host, "Zapisz"));
    expect((await races().get(race.id))!.goal_time_s).toBeNull();
    expect(field(host, "Cel (czas)").value).toBe("");
    expect(host.textContent).toContain("Wpisz czas, na jaki chcesz pobiec.");
  });

  it("clearing the target with an active goal says the goal's time comes back and leaves the goal alone", async () => {
    const race = await addRace({ goalTimeS: 2400 });
    await createGoalsRepo(store).saveSimple({ kind: "raceTime", target: 2400, startDate: today, raceId: race.id });
    const host = await view(race.id);
    expect(host.textContent).toContain("Ten czas pochodzi z Twojego celu. Zmienisz go w Celach");
    expect(host.querySelector("a[href='/app/cele']")).not.toBeNull();

    await type(field(host, "Cel (czas)"), "");
    expect(host.textContent).toContain("Puste pole przywróci 40:00 z Twojego celu.");
    await click(button(host, "Zapisz"));
    expect((await races().get(race.id))!.goal_time_s).toBeNull();
    expect(field(host, "Cel (czas)").value).toBe("40:00");
    expect(host.textContent).toContain("Ten czas pochodzi z Twojego celu.");
    expect(await createGoalsRepo(store).active()).toMatchObject([{ race_id: race.id, target_value: 2400, status: "active" }]);
  });

  it("a different time typed on the race still shows what clearing would bring back", async () => {
    const race = await addRace({ goalTimeS: 2370 });
    await createGoalsRepo(store).saveSimple({ kind: "raceTime", target: 2400, startDate: today, raceId: race.id });
    const host = await view(race.id);
    expect(field(host, "Cel (czas)").value).toBe("39:30");
    expect(host.textContent).toContain("Puste pole przywróci 40:00 z Twojego celu.");
    expect(host.textContent).not.toContain("Ten czas pochodzi z Twojego celu.");
  });

  it("rejects a malformed target without saving", async () => {
    const race = await addRace();
    const host = await view(race.id);
    await type(field(host, "Cel (czas)"), "abc");
    await click(button(host, "Zapisz"));
    expect(host.textContent).toContain("Wpisz czas pasujący do dystansu, np. 39:30 albo 1:25:00.");
    expect((await races().get(race.id))!.goal_time_s).toBeNull();
  });
});

describe("Cele", () => {
  const view = async () => {
    return render(<SimpleGoals goals={await loadGoals(today)} today={today} onChanged={() => {}} health />);
  };

  it("a race goal row shows the target and the countdown, no verdict", async () => {
    const race = await addRace();
    await createGoalsRepo(store).saveSimple({ kind: "raceTime", target: 2400, startDate: today, raceId: race.id });
    const host = await view();
    expect(host.textContent).toContain("40:00 na Dycha Testowa");
    expect(host.textContent).toContain("za 12 dni");
    expect(host.textContent).not.toMatch(FORECAST);
    expect(host.textContent).not.toContain("brakuje");
  });

  it("saving the goal also sets the target of that race", async () => {
    const race = await addRace({ goalTimeS: 2700 });
    const host = await view();
    const row = [...host.querySelectorAll("li")].find((li) => li.textContent?.includes("Czas na start"))!;
    await click(button(row, "Ustaw"));
    await type(row.querySelector("input")!, "39:30");
    await act(async () => {
      row.querySelector("form")!.requestSubmit();
      await new Promise((r) => setTimeout(r, 20));
    });
    expect((await races().get(race.id))!.goal_time_s).toBe(2370);
  });
});

describe("Pulpit", () => {
  const tile = async () => {
    return buildTiles(await loadDashboard(today), today, GRANTED, null).find((x) => x.key === "race")!;
  };

  it("shows the race and the runner's target only", async () => {
    await addRace({ goalTimeS: 2700 });
    expect(await tile()).toMatchObject({ value: "12 dni", sub: "Dycha Testowa · cel 45:00" });
    expect(await tile()).not.toHaveProperty("status");
  });

  it("without a target shows just the race", async () => {
    await addRace();
    expect((await tile()).sub).toBe("Dycha Testowa");
  });
});

describe("Eksport do kalendarza", () => {
  it("leaves out the stored forecast and does not size the event with it", async () => {
    const event = raceEvent(await addRace({ goalTimeS: 2700 }));
    expect(event.description).toBe("Cel: 45:00");
    expect(event.durationMin).toBe(120);
  });
});
