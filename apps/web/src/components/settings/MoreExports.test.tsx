// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ rows: [] as unknown[], wellness: [] as unknown[], nutritionGranted: false, modules: null as string[] | null, strength: null as { name: string; text: string } | null, kinds: [] as string[] }));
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
vi.mock("@/lib/modules", () => ({ useModules: () => state.modules }));
vi.mock("@wydolni/data/csv-export", () => ({
  loadCsvExport: async (_store: unknown, kind: string, today: string) => {
    state.kinds.push(kind);
    return kind === "training" ? { name: `wydolni-treningi-${today}.csv`, text: "csv" } : state.strength;
  },
}));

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
    state.modules = null;
    state.strength = null;
  });

  it("strength log CSV only with the strength module; empty log says so (#2108)", async () => {
    let host = await render();
    expect(host.querySelector("[data-testid=strength-export]")).toBeNull();
    document.body.innerHTML = "";
    state.modules = ["running", "strength"];
    host = await render();
    const button = host.querySelector("[data-testid=strength-export] button") as HTMLButtonElement;
    await act(async () => button.click());
    expect(download).not.toHaveBeenCalled();
    expect(host.textContent).toContain("Nie ma jeszcze zapisanych serii");
    state.strength = { name: "wydolni-silownia-2026-12-07.csv", text: "x" };
    await act(async () => button.click());
    expect(download).toHaveBeenCalledTimes(1);
    expect(download.mock.calls[0]![1]).toBe("wydolni-silownia-2026-12-07.csv");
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
