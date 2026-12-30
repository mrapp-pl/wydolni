// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { syntheticSamples } from "@wydolni/core/activity-fixtures";
import { prepareImport, type ActivityLap } from "@wydolni/core/activity-model";
import { createActivitiesRepo } from "@wydolni/data/activities";
import { createPlanRepo } from "@wydolni/data/plan";
import { createProfileRepo } from "@wydolni/data/profile";
import { memoryStore } from "@wydolni/data/store";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }));
const store = memoryStore();
const repo = createActivitiesRepo(store);
const plan = createPlanRepo(store);
const noShoes = { shoes: [] };
vi.mock("@/lib/data", async (original) => ({ ...(await original<object>()), getStore: () => store }));
vi.mock("./useJournal", async (original) => ({ ...(await original<object>()), useActivitiesRepo: () => repo, useJournalShoes: () => noShoes }));

import { ActivityDetail } from "./ActivityDetail";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const settle = () => act(async () => new Promise((resolve) => setTimeout(resolve, 60)));
async function show(id: string) {
  const host = document.createElement("div");
  document.body.append(host);
  await act(async () => createRoot(host).render(<ActivityDetail id={id} />));
  await settle();
  const press = async (label: string) => {
    const button = Array.from(host.querySelectorAll("button")).find((b) => b.textContent === label);
    await act(async () => button!.click());
    await settle();
  };
  return { text: () => host.textContent ?? "", host, press };
}
const run = (day: string, km: number) => repo.addManual({ started_at: `${day}T07:00:00.000Z`, local_date: day, sport: "run", distance_m: km * 1000, duration_s: km * 330 });
const planned = (day: string, title: string, km: number, unit = "E1") => plan.add({ day, unit, title, distanceKm: km });
const status = async (id: string) => (await plan.all()).find((d) => d.id === id)?.status;

beforeEach(async () => {
  await repo.clear();
  await plan.clear();
  window.localStorage.clear();
});
afterEach(() => {
  document.body.innerHTML = "";
});

describe("the planned session on the workout page", () => {
  it("shows nothing without a plan around the day", async () => {
    const a = await run("2026-12-08", 8);
    const { text } = await show(a.id);
    expect(text()).not.toContain("planu");
  });

  it("asks about a session planned a day earlier; yes links and ticks it", async () => {
    const monday = await planned("2026-12-07", "8 km spokojnie", 8);
    const a = await run("2026-12-08", 8);
    const { text, press } = await show(a.id);
    expect(text()).toContain("To trening z planu na pon. 7 grudnia: 8 km spokojnie?");
    await press("Tak");
    expect(text()).toContain("Z planu na pon. 7 grudnia: 8 km spokojnie");
    expect((await repo.get(a.id))?.plan_day_id).toBe(monday.id);
    expect(await status(monday.id)).toBe("done");
  });

  it("no is remembered, and the link can still be made by hand", async () => {
    const monday = await planned("2026-12-07", "8 km spokojnie", 8);
    const a = await run("2026-12-08", 8);
    const { text, press, host } = await show(a.id);
    await press("Nie");
    expect(text()).not.toContain("To trening z planu");
    await press("Połącz z treningiem z planu");
    const select = Array.from(host.querySelectorAll("select")).find((s) => Array.from(s.options).some((o) => o.value === monday.id))!;
    expect(document.activeElement).toBe(select);
    await act(async () => {
      select.value = monday.id;
      select.dispatchEvent(new Event("change", { bubbles: true }));
    });
    await settle();
    expect(text()).toContain("Z planu na pon. 7 grudnia");
  });

  it("compares the repetitions with the plan", async () => {
    await createProfileRepo(store).addVersion({ validFrom: "2026-01-01", source: "manual", paceZones: { basis: null, t10k: 250 } });
    const session = await planned("2026-12-08", "5×3 min", 10, "V3");
    const parts = [
      { s: 600, v: 2.8, role: "warmup", step: 0 },
      ...[4.1, 4.15, 4.15, 4.2, 4.3].flatMap((v) => [
        { s: 180, v, role: "active", step: 1 },
        { s: 120, v: 2.5, role: "rest", step: 2 },
      ]),
      { s: 300, v: 2.8, role: "cooldown", step: 3 },
    ];
    let at = 0;
    const laps = parts.map((p): ActivityLap => {
      const lap = { startT: at, elapsedS: p.s, timerS: p.s, distanceM: p.s * p.v, avgHr: 150, maxHr: 160, avgPower: null, avgCadence: null, trigger: "time", intensity: p.role, wktStep: p.step };
      at += p.s;
      return lap;
    });
    const samples = syntheticSamples(parts.map((p) => ({ durationS: p.s, speed: p.v, hr: [140, 155] as [number, number] })), { withDistance: true });
    const { activity } = await repo.addImported(prepareImport({ format: "fit", sport: "run", title: "Interwały", startedAt: "2026-12-08T07:00:00.000Z", samples, laps, device: {} }));
    await repo.update(activity.id, { plan_day_id: session.id });
    const { text } = await show(activity.id);
    expect(text()).toContain("Z planu: 5×3 min");
    expect(text()).toContain("1 z 5 powtórzeń w zakresie 3:55–4:00, ostatnie najszybsze. 1 powtórzenie szybciej, 3 wolniej.");
    expect(text()).toContain("Przerwa średnio 300 m, w planie 400 m.");
    expect(text()).not.toContain("Ostatni szybciej od pierwszego");
  });
});
