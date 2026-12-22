// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { addDays } from "@wydolni/core/calendar";
import { memoryStore, type KeyValueStore } from "@wydolni/data";
import type { ActivityRow } from "@wydolni/data/activities";
import { createProfileRepo } from "@wydolni/data/profile";
import { createWellnessRepo } from "@wydolni/data/wellness";
import { LoadCard } from "./LoadCard";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const own = vi.hoisted(() => ({ store: null as unknown }));
vi.mock("@/lib/data", () => ({ getStore: () => own.store }));
// One strength-module session on the signed-in account.
vi.mock("@/components/strength/useStrengthLoad", () => ({
  useStrengthLoad: () => [{ date: "2026-12-10", durationS: 3600, rpe: null, sport: "strength", estimatedRpe: 6 }],
}));

const TODAY = "2026-12-20";
const row = (offset: number, avg_hr: number | null, rpe: number | null = null) =>
  ({ id: String(offset), local_date: addDays(TODAY, -offset), sport: "run", source: "fit", duration_s: 3600, avg_hr, rpe, catalog_unit_code: null }) as unknown as ActivityRow;
const ROWS = [row(1, 140), row(3, 150, 6), row(5, null, 4), row(40, null)];

async function zonesStore(values: { hrMax?: number; lthr?: number } | null, restingDays = 0): Promise<KeyValueStore> {
  const store = memoryStore();
  if (values) await createProfileRepo(store).addVersion({ validFrom: "2026-11-01", source: "manual", ...values, paceZones: { basis: null, t10k: null } });
  for (let i = 1; i <= restingDays; i++) await createWellnessRepo(store).saveDay(addDays(TODAY, -i), { resting_hr: 50 });
  return store;
}

async function mount(node: React.ReactNode) {
  const host = document.createElement("div");
  document.body.append(host);
  await act(async () => createRoot(host).render(node));
  await act(async () => new Promise((resolve) => setTimeout(resolve, 0)));
  const links = [...host.querySelectorAll("a")].map((a) => a.getAttribute("href"));
  return { text: host.textContent ?? "", links };
}

describe("LoadCard: where the numbers come from", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("counts sessions per source and names the assumed values with links to fill them in", async () => {
    own.store = await zonesStore({ hrMax: 190 });
    const { text, links } = await mount(<LoadCard rows={ROWS} today={TODAY} />);
    expect(text).toContain("Skąd wysiłek w tych treningach: 2 z tętna, 1 z oceny, 2 z szacunku.");
    expect(text).toContain("przyjęliśmy: tętno progowe 168 ud./min, tętno spoczynkowe 60 ud./min.");
    expect(links).toEqual(["/app/profil", "/app/zywienie"]);
    expect(text).toContain("Oceń 3 treningi, które mają zapisane tętno");
  });

  it("says that ratings were converted to the heart-rate scale", async () => {
    own.store = await zonesStore({ hrMax: 190 });
    const { text } = await mount(<LoadCard rows={[row(1, 140, 2), row(3, 140, 2), row(6, 140, 2), row(8, null, 2)]} today={TODAY} />);
    expect(text).toContain("Oceny przeliczyliśmy na skalę tętna (× 2)");
  });

  it("asks for HRmax or LTHR when heart rate is recorded but cannot be used", async () => {
    own.store = await zonesStore(null);
    const { text, links } = await mount(<LoadCard rows={ROWS} today={TODAY} />);
    expect(text).toContain("Skąd wysiłek w tych treningach: 2 z oceny, 3 z szacunku.");
    expect(text).toContain("z którego jeszcze nie korzystamy: 2.");
    expect(links).toEqual(["/app/profil"]);
  });

  it("coach view: the athlete's heart-rate data, no links, and never the coach's own strength sessions", async () => {
    own.store = await zonesStore(null);
    const store = await zonesStore({ hrMax: 190, lthr: 170 }, 6);
    const shared = await mount(<LoadCard rows={ROWS} today={TODAY} athlete={{ store, readResting: true }} />);
    expect(shared.text).toContain("Skąd wysiłek w tych treningach: 2 z tętna, 1 z oceny, 1 z szacunku.");
    expect(shared.text).not.toContain("przyjęliśmy:");
    expect(shared.links).toEqual([]);
    const notShared = await mount(<LoadCard rows={ROWS} today={TODAY} athlete={{ store, readResting: false }} />);
    expect(notShared.text).toContain("Nie widzimy tych danych podopiecznego, więc przyjęliśmy: tętno spoczynkowe 60 ud./min.");
  });

  it("a failed read says so and counts without heart rate", async () => {
    own.store = { getItem: () => Promise.reject(new Error("x")), setItem: () => Promise.reject(new Error("x")), removeItem: () => Promise.reject(new Error("x")) };
    const { text } = await mount(<LoadCard rows={ROWS} today={TODAY} />);
    expect(text).toContain("Na razie liczymy bez niego.");
  });
});
