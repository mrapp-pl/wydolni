// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { syntheticSamples } from "@wydolni/core/activity-fixtures";
import { prepareImport, type ActivityLap } from "@wydolni/core/activity-model";
import { createActivitiesRepo } from "@wydolni/data/activities";
import { memoryStore } from "@wydolni/data/store";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }));
const store = memoryStore();
const repo = createActivitiesRepo(store);
const noShoes = { shoes: [] };
vi.mock("@/lib/data", async (original) => ({ ...(await original<object>()), getStore: () => store }));
vi.mock("./useJournal", async (original) => ({ ...(await original<object>()), useActivitiesRepo: () => repo, useJournalShoes: () => noShoes }));

import { ActivityDetail } from "./ActivityDetail";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/** Invented 5 × (3 min / 90 s) session; `distances` replaces the lap distance of the repetitions. */
async function show(options: { labelled: boolean; noGps?: boolean; distances?: number[] }) {
  const parts = [
    { s: 600, v: 2.8, role: "warmup", step: 0 },
    ...Array.from({ length: 5 }, () => [
      { s: 180, v: 5, role: "active", step: 1 },
      { s: 90, v: 2.5, role: "rest", step: 2 },
    ]).flat(),
    { s: 300, v: 2.8, role: "cooldown", step: 3 },
  ];
  let t = 0;
  let rep = 0;
  const laps = parts.map((p): ActivityLap => {
    const distanceM = p.role === "active" ? (options.distances?.[rep++] ?? p.s * p.v) : p.s * p.v;
    const lap = { startT: t, elapsedS: p.s, timerS: p.s, distanceM, avgHr: 150, maxHr: 160, avgPower: null, avgCadence: null, trigger: "time" };
    t += p.s;
    return options.labelled ? { ...lap, intensity: p.role, wktStep: p.step } : lap;
  });
  const samples = syntheticSamples(parts.map((p) => ({ durationS: p.s, speed: p.v, hr: [140, 155] as [number, number] })), { withDistance: true, noGps: options.noGps });
  await repo.clear();
  const { activity } = await repo.addImported(prepareImport({ format: "fit", sport: options.noGps ? "treadmill" : "run", title: "Interwały", startedAt: "2026-12-01T07:00:00.000Z", samples, laps, device: {} }));
  const host = document.createElement("div");
  document.body.append(host);
  await act(async () => createRoot(host).render(<ActivityDetail id={activity.id} />));
  await act(async () => new Promise((resolve) => setTimeout(resolve, 50)));
  const table = Array.from(host.querySelectorAll("table")).find((x) => x.querySelector("caption")?.textContent?.startsWith("Odcinki "));
  return { caption: table?.querySelector("caption")?.textContent, rows: Array.from(table?.querySelectorAll("tbody tr") ?? []).map((tr) => Array.from(tr.children).map((td) => td.textContent)), text: host.textContent ?? "" };
}

describe("ActivityDetail — intervals", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("uses the laps of a structured session and says so", async () => {
    const { caption, rows } = await show({ labelled: true });
    expect(caption).toBe("Odcinki z zegarka");
    expect(rows).toHaveLength(5);
    expect(rows[0]!.slice(0, 5)).toEqual(["1", "900 m", "3:00", "3:20", "150 / 160"]);
    expect(rows[0]![5]).toContain("1:30 trucht");
  });

  it("rows saved earlier (no lap roles) still show the detected intervals", async () => {
    const { caption, rows } = await show({ labelled: false });
    expect(caption).toBe("Odcinki wykryte z zapisu");
    expect(rows).toHaveLength(5);
  });

  it("treadmill with nonsense lap distances: times without distance, pace or spread", async () => {
    const { rows, text } = await show({ labelled: true, noGps: true, distances: [300, 900, 420, 800, 250] });
    expect(rows[0]!.slice(0, 4)).toEqual(["1", "–", "3:00", "–"]);
    expect(rows[0]![5]).not.toMatch(/trucht|w miejscu/);
    expect(text).not.toContain("Rozrzut odcinków");
  });
});
