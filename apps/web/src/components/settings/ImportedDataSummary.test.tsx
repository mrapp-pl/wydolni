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
  it("shows an empty state with a link to the import cards when nothing was imported", async () => {
    const host = document.createElement("div");
    document.body.append(host);
    await act(async () => createRoot(host).render(<ImportedDataSummary />));
    expect(host.textContent).toContain("Nic jeszcze nie zaimportowano");
    const link = host.querySelector('a[href="#garmin-import-title"]');
    expect(link?.textContent).toBe("Przejdź do wczytywania plików");
    // Touch target: a bare 20 px text link is too small to hit on a phone.
    expect(link?.className).toContain("pointer-coarse:min-h-11");
  });
  it("shows per-source last import and counts", async () => {
    state.wellness = [{ source: "garmin", created_at: "2026-12-03T10:00:00Z", sleep_minutes: 400, resting_hr: 50 }];
    state.activities = [{ source: "fit", created_at: "2026-12-04T10:00:00Z" }];
    const text = await render();
    expect(text).toContain("Garmin (eksport)");
    expect(text).toContain("Ostatni import: 3 grudnia 2026");
    expect(text).toContain("Noce snu: 1");
    expect(text).toContain("Pliki FIT");
    expect(text).toContain("Treningi: 1");
    // Zero says nothing about a file with workouts only; it looked like a failed sleep import.
    expect(text).not.toContain(": 0");
  });
  it("a source without any counted entry (only steps) has no date of the last import", async () => {
    state.wellness = [{ source: "health", created_at: "2026-12-03T10:00:00Z", steps: 8000 }];
    state.activities = [];
    const text = await render();
    expect(text).toContain("Apple Health / Health Connect");
    expect(text).not.toContain("Ostatni import:");
  });
  it("shows a dismissible hint for a source imported more than 14 days ago", async () => {
    state.wellness = [{ source: "garmin", created_at: "2020-01-01T10:00:00Z", sleep_minutes: 400 }];
    state.activities = [];
    const host = document.createElement("div");
    document.body.append(host);
    await act(async () => createRoot(host).render(<ImportedDataSummary />));
    expect(host.textContent).toContain("Wczytaj nowszy plik");
    expect(host.querySelector('a[href="#garmin-import-title"]')?.className).toContain("pointer-coarse:min-h-11");
    const btn = [...host.querySelectorAll("button")].find((b) => b.textContent === "Ukryj");
    expect(btn?.className).toContain("pointer-coarse:min-h-11");
    await act(async () => btn?.click());
    expect(host.textContent).not.toContain("Wczytaj nowszy plik");
  });
  it("shows no hint for a fresh import", async () => {
    state.wellness = [{ source: "garmin", created_at: new Date().toISOString(), sleep_minutes: 400 }];
    expect(await render()).not.toContain("Wczytaj nowszy plik");
  });
});
