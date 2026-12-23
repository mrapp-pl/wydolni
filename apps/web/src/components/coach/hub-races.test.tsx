// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { addDays, todayLocal } from "@wydolni/core/calendar";
import { memoryStore, type KeyValueStore } from "@wydolni/data";
import { createRacesRepo, type RacesRepo } from "@wydolni/data/races";
import { seriousViolations } from "@/test/axe";
import { HubRaces } from "./HubRaces";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLElement;
let root: ReturnType<typeof createRoot>;
let store: KeyValueStore;
let repo: RacesRepo;
const today = todayLocal();
const render = () => act(async () => root.render(<HubRaces store={store} />));
const group = (name: string) => host.querySelector(`section[aria-label="${name}"]`);

beforeEach(() => {
  store = memoryStore();
  repo = createRacesRepo(store);
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(async () => {
  await act(async () => root.unmount());
  document.body.innerHTML = "";
});

describe("HubRaces", () => {
  it("shows the athlete's upcoming races with the goal, and past ones with the result", async () => {
    await repo.add({ name: "Bieg Zimowy", raceDate: addDays(today, 30), distanceKm: 10, priority: "A", goalTimeS: 2700, notes: "prywatna notatka" });
    const done = await repo.add({ name: "Bieg Jesienny", raceDate: addDays(today, -40), distanceKm: 5, priority: "C", goalTimeS: 1300 });
    await repo.setResult(done.id, { officialTimeS: 1325 });
    await render();
    const next = group("Najbliższe starty")!;
    expect(next.textContent).toContain("Bieg Zimowy");
    expect(next.textContent).toContain("10 km · za 30 dni");
    expect(next.textContent).toContain("Cel: 45:00");
    const past = group("Wcześniejsze starty")!;
    expect(past.textContent).toContain("Bieg Jesienny");
    expect(past.textContent).toContain("Ukończony");
    expect(past.textContent).toContain("Wynik: 22:05");
    expect(host.textContent).not.toContain("prywatna notatka");
    expect(host.querySelector("button, input")).toBeNull();
    expect(await seriousViolations(<div dangerouslySetInnerHTML={{ __html: host.innerHTML }} />)).toEqual([]);
  });

  it("a future race marked as not running stays with the upcoming ones, by date", async () => {
    const dns = await repo.add({ name: "Bieg Odpuszczony", raceDate: addDays(today, 20), distanceKm: 10, priority: "C" });
    await repo.update(dns.id, { status: "dns" });
    await repo.add({ name: "Bieg Zimowy", raceDate: addDays(today, 30), distanceKm: 10, priority: "A" });
    await render();
    const items = [...group("Najbliższe starty")!.querySelectorAll("li")].map((li) => li.textContent);
    expect(items[0]).toContain("Bieg Odpuszczony");
    expect(items[0]).toContain("Bez startu");
    expect(items[1]).toContain("Bieg Zimowy");
    expect(group("Wcześniejsze starty")).toBeNull();
  });

  it("no races yet: says so instead of an empty card", async () => {
    await render();
    expect(host.textContent).toContain("Sportowiec nie ma jeszcze zapisanych startów.");
    expect(group("Najbliższe starty")).toBeNull();
  });
});
