// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  wellness: [] as Array<Record<string, unknown>>,
  activities: [] as Array<Record<string, unknown>>,
}));
vi.mock("@wydolni/data/wellness", () => ({ createWellnessRepo: () => ({ range: async () => state.wellness }) }));
vi.mock("@wydolni/data/activities", () => ({ createActivitiesRepo: () => ({ list: async () => state.activities }) }));
vi.mock("@/lib/data", () => ({ getStore: () => ({}) }));

import { ImportedDataSummary } from "./ImportedDataSummary";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

async function render() {
  const host = document.createElement("div");
  document.body.append(host);
  await act(async () => createRoot(host).render(<ImportedDataSummary />));
  return host.textContent ?? "";
}

describe("ImportedDataSummary", () => {
  it("shows an empty state when nothing was imported", async () => {
    expect(await render()).toContain("Nic jeszcze nie zaimportowano");
  });
  it("shows per-source last import and counts", async () => {
    state.wellness = [{ source: "garmin", created_at: "2026-12-03T10:00:00Z", sleep_minutes: 400, resting_hr: 50 }];
    state.activities = [{ source: "fit", created_at: "2026-12-04T10:00:00Z" }];
    const text = await render();
    expect(text).toContain("Garmin (eksport)");
    expect(text).toContain("Ostatni import: 2026-12-03");
    expect(text).toContain("noce snu: 1");
    expect(text).toContain("Pliki FIT");
    expect(text).toContain("Treningi: 1");
  });
});
