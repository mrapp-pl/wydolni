// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ rows: [] as unknown[], wellness: [] as unknown[], nutritionGranted: false }));
const download = vi.hoisted(() => vi.fn());
vi.mock("@/components/journal/useJournal", () => ({ useActivities: () => ({ rows: state.rows }) }));
vi.mock("@/components/legal/ConsentGate", () => ({
  ConsentGate: ({ children }: { children: React.ReactNode }) => (state.nutritionGranted ? <>{children}</> : null),
}));
vi.mock("@/components/settings/DailyExportCard", () => ({ DailyExportCard: () => <div data-testid="daily-form" /> }));
vi.mock("@/components/nutrition/ExportCard", () => ({ ExportCard: () => <div data-testid="xlsx-form" /> }));
vi.mock("@/components/nutrition/model", () => ({ useRepos: () => ({}) }));
vi.mock("@/components/nutrition/ui", () => ({ useToday: () => "2026-12-07" }));
vi.mock("@/lib/data", () => ({ getStore: () => ({}) }));
vi.mock("@wydolni/data/wellness", () => ({ createWellnessRepo: () => ({ range: async () => state.wellness }) }));
vi.mock("@/lib/download", () => ({ downloadBlob: download }));
vi.mock("@wydolni/core/activity-csv", () => ({ activitiesToCsv: () => "csv" }));

import { MoreExports } from "./MoreExports";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

async function render() {
  const host = document.createElement("div");
  document.body.append(host);
  await act(async () => createRoot(host).render(<MoreExports />));
  return host;
}

describe("MoreExports", () => {
  afterEach(() => {
    document.body.innerHTML = "";
    download.mockReset();
    state.rows = [];
    state.wellness = [];
    state.nutritionGranted = false;
  });

  it("describes the CSV export and disables it for an empty journal", async () => {
    const host = await render();
    expect(host.textContent).toContain("Treningi (CSV)");
    expect(host.textContent).toContain("Dziennik jest pusty");
    expect(host.querySelector("button")!.disabled).toBe(true);
    expect(host.querySelector("[data-testid=xlsx-form]")).toBeNull();
  });

  it("downloads the CSV with the existing file name pattern", async () => {
    state.rows = [{ id: "a" }];
    const host = await render();
    await act(async () => host.querySelector("button")!.click());
    expect(download).toHaveBeenCalledTimes(1);
    expect(download.mock.calls[0]![1]).toMatch(/^wydolni-treningi-\d{4}-\d{2}-\d{2}\.csv$/);
  });

  it("shows the monthly spreadsheet only with the nutrition consent", async () => {
    state.nutritionGranted = true;
    const host = await render();
    expect(host.textContent).toContain("Miesiąc w arkuszu (XLSX)");
    expect(host.querySelector("[data-testid=xlsx-form]")).not.toBeNull();
  });

  it("disables the body-data export when nothing is logged", async () => {
    const host = await render();
    const button = host.querySelector("[data-testid=body-export] button") as HTMLButtonElement;
    expect(host.textContent).toContain("Nie ma jeszcze zapisanych pomiarów");
    expect(button.disabled).toBe(true);
    await act(async () => button.click());
    expect(download).not.toHaveBeenCalled();
  });

  it("downloads body data as CSV", async () => {
    state.wellness = [{ day: "2026-12-01", weight_kg: 72.4 }];
    const host = await render();
    const button = host.querySelector("[data-testid=body-export] button") as HTMLButtonElement;
    expect(button.disabled).toBe(false);
    await act(async () => button.click());
    expect(download).toHaveBeenCalledTimes(1);
    expect(download.mock.calls[0]![1]).toMatch(/^wydolni-dane-ciala-\d{4}-\d{2}-\d{2}\.csv$/);
  });
});
