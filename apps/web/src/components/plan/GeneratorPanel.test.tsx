// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { getUnit, isRotatedUnit } from "@wydolni/core/catalog";
import { parsePlanPaces } from "@wydolni/core/plan-paces";
import { catalogUnitId, type PlanDayInput, type PlanDayRow } from "@wydolni/data/plan";
import type { RaceInput, RaceRow } from "@wydolni/data/races";
import type { Athlete } from "./data";

const db = vi.hoisted(() => ({ days: [] as PlanDayInput[], races: [] as RaceInput[], failOnce: false, planned: [] as PlanDayRow[], done: [] as { date: string; distanceKm: number }[], goals: [] as unknown[], ranges: [] as string[][] }));
vi.mock("./data", () => ({
  repos: () => ({
    plan: {
      listRange: async () => db.planned,
      executed: async () => db.done,
      replacePlanned: async (from: string, to: string, days: PlanDayInput[]) => {
        db.ranges.push([from, to]);
        if (days.length === 0) return { removed: 0, added: 0, coachKept: 0 };
        if (db.failOnce) {
          db.failOnce = false;
          throw new Error("offline");
        }
        db.days = days;
        return { removed: 0, added: days.length, coachKept: 0 };
      },
    },
    races: {
      add: async (race: RaceInput) => {
        db.races.push(race);
        return { id: `new${db.races.length}` };
      },
      update: async (id: string, patch: unknown) => {
        db.goals.push([id, patch]);
      },
    },
  }),
}));

import { GeneratorPanel } from "./GeneratorPanel";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const athlete = { level: "B", zones: {} } as unknown as Athlete;
const race = { id: "r1", name: "Maraton", race_date: "2027-04-18", status: "planned", priority: "A", distance_m: 42195 } as unknown as RaceRow;

const peak = (host: HTMLElement) => host.textContent?.match(/Szczyt[^·]*?(\d+[,.]?\d*) km/)?.[0] ?? "";

describe("GeneratorPanel — spokojniejszy plan (#1211)", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("zaznaczenie „Spokojniejszy plan” obniża szczyt w podglądzie", async () => {
    const host = document.createElement("div");
    document.body.append(host);
    await act(async () => createRoot(host).render(<GeneratorPanel athlete={athlete} races={[race]} today="2026-12-01" onSaved={() => {}} />));
    await act(async () => [...host.querySelectorAll("button")].find((b) => b.textContent?.includes("Zaplanuj blok"))!.click());
    const input = host.querySelector<HTMLInputElement>("input[inputmode='decimal']")!;
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, "40");
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
    const normal = peak(host);
    expect(normal).not.toBe("");
    const box = host.querySelector<HTMLInputElement>("input[type='checkbox']")!;
    expect(host.textContent).toContain("Spokojniejszy plan");
    await act(async () => box.click());
    const calmer = peak(host);
    expect(calmer).not.toBe("");
    expect(calmer).not.toBe(normal);
  });
});

describe("GeneratorPanel — plan by level (5 km to half marathon)", () => {
  const half = { id: "h1", name: "Półmaraton", race_date: "2027-03-07", status: "planned", priority: "A", distance_m: 21097.5, goal_time_s: 5400 } as unknown as RaceRow;
  let host: HTMLDivElement;
  let savedFrom = "";

  const field = (label: string) => {
    const el = [...host.querySelectorAll("label")].find((l) => l.textContent?.startsWith(label))!;
    return document.getElementById(el.htmlFor) as HTMLInputElement | HTMLSelectElement;
  };
  const type = (label: string, value: string) =>
    act(async () => {
      const el = field(label);
      const proto = el instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
      Object.getOwnPropertyDescriptor(proto, "value")!.set!.call(el, value);
      el.dispatchEvent(new Event(el instanceof HTMLSelectElement ? "change" : "input", { bubbles: true }));
    });
  const click = (text: string) => act(async () => [...host.querySelectorAll("button")].find((b) => b.textContent === text)!.click());
  const weeks = () => [...host.querySelectorAll("ol[aria-label='Tygodnie planu'] > li")].map((li) => li.textContent ?? "");
  const open = async (races: RaceRow[], who: Athlete = athlete) => {
    db.days = [];
    db.races = [];
    db.goals = [];
    db.ranges = [];
    savedFrom = "";
    host = document.createElement("div");
    document.body.append(host);
    await act(async () => createRoot(host).render(<GeneratorPanel athlete={who} races={races} today="2026-11-27" onSaved={(d) => (savedFrom = d)} />));
    await click("Zaplanuj blok");
  };
  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("the goal of the race fills the target; the preview shows km, long run, key session and why", async () => {
    await open([half]);
    expect(field("Czas docelowy").value).toBe("1:30:00");
    expect(host.textContent).toContain("Tempo startowe 4:16/km");
    await type("Kilometry tygodniowo teraz", "50");
    expect(weeks()).toHaveLength(14);
    expect(weeks()[0]).toMatch(/50 km · długi \d+ km/);
    expect(weeks()[11]).toContain("Pod start");
    expect(weeks()[11]).toMatch(/w tym 3×3 km po 4:16\/km/);
    expect(weeks()[13]).toContain("Tydzień startu");
    expect(host.textContent).toContain("Zaczynasz od obecnych 50 km");
    await click("Zapisz plan");
    expect(savedFrom).toBe("2026-11-30");
    expect(db.races).toEqual([]);
    const race = db.days.find((d) => d.raceId);
    expect(race).toMatchObject({ day: "2027-03-07", raceId: "h1", intensity: null });
    const runs = db.days.filter((d) => !d.raceId);
    expect(runs.every((d) => parsePlanPaces(d.intensity) !== null)).toBe(true);
  });

  it("a race moved to an earlier date: the days up to its old date are replaced too, and the note says so", async () => {
    db.planned = [{ day: "2027-03-21", race_id: "h1", status: "planned" } as PlanDayRow];
    await open([half]);
    db.planned = [];
    await type("Kilometry tygodniowo teraz", "50");
    expect(host.textContent).toContain("21 marca");
    await click("Zapisz plan");
    expect(db.ranges).toEqual([["2026-11-30", "2027-03-07"], ["2027-03-08", "2027-03-21"]]);
    await open([half]);
    await type("Kilometry tygodniowo teraz", "50");
    await click("Zapisz plan");
    expect(db.ranges).toEqual([["2026-11-30", "2027-03-07"]]);
  });

  it("another race planned between the new and the old date keeps its days, and the note names both ranges", async () => {
    db.planned = [{ day: "2027-03-14", race_id: "b1", status: "planned" }, { day: "2027-03-21", race_id: "h1", status: "planned" }] as PlanDayRow[];
    await open([half]);
    db.planned = [];
    await type("Kilometry tygodniowo teraz", "50");
    expect(host.textContent).toContain("od 30 listopada do 7 marca i usunę od 15 marca do 21 marca, czyli dni do starej daty startu.");
    await click("Zapisz plan");
    expect(db.ranges).toEqual([["2026-11-30", "2027-03-07"], ["2027-03-15", "2027-03-21"]]);
  });

  it("the race was part of a longer plan for a later race: only its old day goes, the days of that plan stay", async () => {
    db.planned = [{ day: "2027-03-16", race_id: null, status: "planned" }, { day: "2027-03-21", race_id: "h1", status: "planned" }, { day: "2027-04-18", race_id: "c1", status: "planned" }] as PlanDayRow[];
    await open([half]);
    db.planned = [];
    await type("Kilometry tygodniowo teraz", "50");
    expect(host.textContent).toContain("od 30 listopada do 7 marca i usunę start ze starej daty, 21 marca.");
    await click("Zapisz plan");
    expect(db.ranges).toEqual([["2026-11-30", "2027-03-07"], ["2027-03-21", "2027-03-21"]]);
  });

  it("a different target gives a different plan", async () => {
    await open([half]);
    await type("Kilometry tygodniowo teraz", "50");
    const before = weeks();
    await type("Czas docelowy", "2:00:00");
    expect(weeks()).not.toEqual(before);
    expect(weeks()[11]).toContain("5:41/km");
  });

  it("planning again in the middle of a block: the first week does not repeat the units of the week before it", async () => {
    await open([half]);
    await type("Kilometry tygodniowo teraz", "50");
    await click("Zapisz plan");
    const units = (from: string, to: string) => db.days.flatMap((d) => (d.day >= from && d.day <= to && d.unit && isRotatedUnit(getUnit(d.unit)!) ? [d.unit] : []));
    const first = units("2026-11-30", "2026-12-06");
    expect(first.length).toBeGreaterThan(0);
    // the week before the new plan holds what the plan would start with
    db.planned = first.map((unit, i) => ({ id: `p${i}`, day: `2026-11-2${4 + i}`, race_id: null, status: "planned", catalog_unit_id: catalogUnitId(unit) }) as unknown as PlanDayRow);
    await open([half]);
    db.planned = [];
    await type("Kilometry tygodniowo teraz", "50");
    await click("Zapisz plan");
    const again = units("2026-11-30", "2026-12-06");
    expect(again.length).toBeGreaterThan(0);
    expect(again.filter((u) => first.includes(u))).toEqual([]);
  });

  it("a target typed for a race without a goal is saved with the race; a race with another goal keeps its own", async () => {
    await open([{ ...half, goal_time_s: null }]);
    await type("Kilometry tygodniowo teraz", "50");
    await type("Czas docelowy", "1:40:00");
    expect(host.textContent).not.toContain("W Startach zostaje cel");
    await click("Zapisz plan");
    expect(db.goals).toEqual([["h1", { goal_time_s: 6000 }]]);

    await open([half]);
    await type("Kilometry tygodniowo teraz", "50");
    expect(host.textContent).not.toContain("W Startach zostaje cel");
    await type("Czas docelowy", "1:40:00");
    expect(host.textContent).toContain("W Startach zostaje cel 1:30:00.");
    await click("Zapisz plan");
    expect(db.goals).toEqual([]);
  });

  it("weekly km come from the journal until the runner types their own", async () => {
    db.done = ["2026-11-03", "2026-11-10", "2026-11-17"].map((date) => ({ date, distanceKm: 42 }));
    await open([half]);
    db.done = [];
    expect(field("Kilometry tygodniowo teraz").value).toBe("42");
    expect(host.textContent).toContain("Średnio z ostatnich tygodni w dzienniku.");
    expect(weeks()).toHaveLength(14);
    await type("Kilometry tygodniowo teraz", "");
    expect(field("Kilometry tygodniowo teraz").value).toBe("");
    expect(weeks()).toEqual([]);
  });

  it("without a target, a result or a profile it asks for one of them, and a result is enough", async () => {
    await open([{ ...half, goal_time_s: null }]);
    await type("Kilometry tygodniowo teraz", "40");
    expect(weeks()).toEqual([]);
    expect(host.textContent).toContain("Wpisz czas docelowy albo ostatni wynik");
    await type("Ostatni wynik", "k10");
    await type("Czas wyniku", "45:00");
    expect(weeks()).toHaveLength(14);
    await type("Czas wyniku", "5:00");
    expect(host.textContent).toContain("Wpisz czas pasujący do dystansu");
    expect(weeks()).toEqual([]);
  });

  it("a race outside the calendar is added on save, and only once when the first try fails", async () => {
    await open([]);
    await type("Dystans", "k10");
    await type("Data startu", "2027-02-07");
    await type("Kilometry tygodniowo teraz", "35");
    await type("Czas docelowy", "50:00");
    expect(weeks()).toHaveLength(10);
    db.failOnce = true;
    await click("Zapisz plan");
    expect(host.textContent).toContain("Nie udało się zapisać planu");
    await click("Zapisz plan");
    expect(db.races).toEqual([{ name: "10 km", raceDate: "2027-02-07", distanceKm: 10, priority: "A", goalTimeS: 3000 }]);
    expect(db.days.find((d) => d.raceId)?.raceId).toBe("new1");
  });

  it("says openly that time is short and the target is far from the present km", async () => {
    await open([{ ...half, race_date: "2027-01-03", goal_time_s: 4500 }]);
    await type("Kilometry tygodniowo teraz", "30");
    expect(host.textContent).toContain("Do startu jest mało czasu: 5 tyg.");
    expect(host.textContent).toContain("daleko od Twojej obecnej objętości");
  });

  it("every other race is in the preview or named with the reason", async () => {
    const extra = (id: string, name: string, race_date: string) => ({ ...half, id, name, race_date, priority: "C", distance_m: 5000, goal_time_s: null }) as unknown as RaceRow;
    await open([half, extra("a", "Parkowa piątka", "2027-02-06"), extra("b", "Bieg zimowy", "2027-02-07"), extra("c", "Bieg nocny", "2027-02-07"), extra("d", "Środowy test", "2027-03-03")]);
    await type("Kilometry tygodniowo teraz", "50");
    expect(weeks()[9]).toContain("Parkowa piątka");
    expect(weeks()[9]).toContain("Bieg zimowy");
    expect(weeks()[13]).toContain("Półmaraton");
    expect(weeks()[13]).toContain("Środowy test");
    expect(host.textContent).not.toContain("Mniej km niż zwykle");
    await click("3");
    expect(weeks()[9]).toContain("Mniej km niż zwykle, bo starty zajmują dni biegowe.");
    await click("5");
    expect(host.textContent).toContain("Bieg nocny (7 lutego) nie wejdzie do planu, bo tego dnia jest już inny start.");
    await click("Zapisz plan");
    expect(db.days.flatMap((d) => (d.raceId ? [d.raceId] : []))).toEqual(["a", "b", "d", "h1"]);
  });

  it("the marathon block names the race it cannot take", async () => {
    const extra = (id: string, name: string, race_date: string) => ({ ...race, id, name, race_date, priority: "C", distance_m: 5000 }) as unknown as RaceRow;
    await open([race, extra("a", "Pierwszy", "2027-02-06"), extra("b", "Drugi", "2027-02-07")]);
    await type("Kilometry tygodniowo teraz", "50");
    expect(host.textContent).toMatch(/(Pierwszy|Drugi) \(\d lutego\) nie wejdzie do planu, bo w tym tygodniu jest już inny start/);
  });
});
