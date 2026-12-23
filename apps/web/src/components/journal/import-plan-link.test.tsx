// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createActivitiesRepo } from "@wydolni/data/activities";
import { createPlanRepo } from "@wydolni/data/plan";
import { memoryStore } from "@wydolni/data/store";

const store = memoryStore();
const repo = createActivitiesRepo(store);
const plan = createPlanRepo(store);
vi.mock("@/lib/data", async (original) => ({ ...(await original<object>()), getStore: () => store }));

import { ImportCard } from "./ImportCard";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/** Invented 30-minute run north at 3 m/s (5.4 km). */
function gpx(start: string): string {
  const at = Date.parse(start);
  const points = Array.from({ length: 181 }, (_, i) => `<trkpt lat="${(52 + (i * 30) / 111_195).toFixed(6)}" lon="21.0"><time>${new Date(at + i * 10_000).toISOString()}</time></trkpt>`);
  return `<gpx version="1.1"><trk><type>running</type><trkseg>${points.join("")}</trkseg></trk></gpx>`;
}

async function start(starts: string[]) {
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  await act(async () => root.render(<ImportCard repo={repo} onImported={() => {}} />));
  const input = host.querySelector('[data-testid="journal-file-input"]') as HTMLInputElement;
  Object.defineProperty(input, "files", { value: starts.map((s, i) => new File([gpx(s)], `${i}.gpx`)), configurable: true });
  await act(async () => void input.dispatchEvent(new Event("change", { bubbles: true })));
  return { host, root };
}

const pause = (ms: number) => act(async () => new Promise((r) => setTimeout(r, ms)));

async function importFiles(...starts: string[]) {
  const { host } = await start(starts);
  for (let i = 0; i < 60 && !/Zapisano|Zaimportowano|planu/.test(host.textContent?.replace(/Zapisane treningi/, "") ?? ""); i++) await pause(50);
  const press = async (label: string) => {
    const button = Array.from(host.querySelectorAll("button")).find((b) => b.textContent === label);
    await act(async () => button!.click());
    await pause(20);
  };
  return { text: () => host.textContent ?? "", press };
}

const status = async (id: string) => (await plan.all()).find((d) => d.id === id)?.status;
const session = (day: string) => plan.add({ day, unit: "E1", title: "5 km spokojnie", distanceKm: 5 });

describe("import and the plan", () => {
  beforeEach(async () => {
    await repo.clear();
    await plan.clear();
    window.localStorage.clear();
  });
  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("links the session of the day at once and can undo it", async () => {
    const today = await session("2026-12-08");
    const { text, press } = await importFiles("2026-12-08T08:00:00.000Z");
    expect(text()).toContain("Połączono z planem: 5 km spokojnie.");
    expect(await status(today.id)).toBe("done");
    await press("To nie ten trening");
    expect(text()).not.toContain("Połączono z planem");
    expect(await status(today.id)).toBe("planned");
    expect((await repo.list())[0]!.plan_day_id).toBeNull();
  });

  it("asks before it links a session of the day before", async () => {
    const monday = await session("2026-12-07");
    const { text, press } = await importFiles("2026-12-08T08:00:00.000Z");
    expect(text()).toContain("To trening z planu na pon. 7 grudnia: 5 km spokojnie?");
    expect(await status(monday.id)).toBe("planned");
    await press("Tak, zaznacz jako zrobiony");
    expect(await status(monday.id)).toBe("done");
    expect((await repo.list())[0]!.plan_day_id).toBe(monday.id);
  });

  it("a session marked as changed before the import keeps its mark", async () => {
    const today = await session("2026-12-08");
    await plan.setStatus(today.id, "changed");
    const { press } = await importFiles("2026-12-08T08:00:00.000Z");
    expect(await status(today.id)).toBe("changed");
    await press("To nie ten trening");
    expect(await status(today.id)).toBe("changed");
  });

  it("undoing a batch leaves a session ticked before the import ticked", async () => {
    const [tue, thu] = [await session("2026-12-08"), await session("2026-12-10")];
    await plan.setStatus(tue.id, "done");
    const { press } = await importFiles("2026-12-08T08:00:00.000Z", "2026-12-10T08:00:00.000Z");
    expect(await status(thu.id)).toBe("done");
    await press("Cofnij import");
    expect([await status(tue.id), await status(thu.id)]).toEqual(["done", "planned"]);
  });

  it("links several files at once; undoing the import puts the plan back", async () => {
    const days = [await session("2026-12-08"), await session("2026-12-10")];
    const { text, press } = await importFiles("2026-12-08T08:00:00.000Z", "2026-12-10T08:00:00.000Z");
    expect(text()).toContain("Połączono z planem: 2.");
    await press("Cofnij import");
    expect(await Promise.all(days.map((d) => status(d.id)))).toEqual(["planned", "planned"]);
  });

  it("links the runs also when the user leaves the journal during the import", async () => {
    const days = [await session("2026-12-08"), await session("2026-12-10")];
    let leave = () => {};
    const left = new Promise<void>((resolve) => (leave = resolve));
    const add = repo.addImported;
    const slow = vi.spyOn(repo, "addImported").mockImplementation(async (data) => (await left, add(data)));
    const { root } = await start(["2026-12-08T08:00:00.000Z", "2026-12-10T08:00:00.000Z"]);
    await act(async () => root.unmount());
    expect(await repo.list()).toEqual([]);
    leave();
    for (let i = 0; i < 60 && (await status(days[1]!.id)) !== "done"; i++) await pause(50);
    expect(await Promise.all(days.map((d) => status(d.id)))).toEqual(["done", "done"]);
    expect((await repo.list()).map((a) => a.plan_day_id).sort()).toEqual(days.map((d) => d.id).sort());
    slow.mockRestore();
  });
});
