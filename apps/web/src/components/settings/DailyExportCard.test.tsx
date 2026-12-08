// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";

const download = vi.hoisted(() => vi.fn());
vi.mock("@/lib/download", () => ({ downloadBlob: download }));

import { DailyExportCard } from "./DailyExportCard";
import type { Repos } from "@/components/nutrition/model";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function repos(over: { meals?: unknown[]; wellness?: unknown[]; fail?: boolean } = {}): Repos {
  return {
    nutrition: {
      mealsBetween: async () => {
        if (over.fail) throw new Error("x");
        return over.meals ?? [];
      },
      waterBetween: async () => [],
    },
    wellness: { range: async () => over.wellness ?? [] },
  } as unknown as Repos;
}

async function press(r: Repos) {
  const host = document.createElement("div");
  document.body.append(host);
  await act(async () => createRoot(host).render(<DailyExportCard repos={r} activities={[]} />));
  await act(async () => host.querySelector("button")!.click());
  return host;
}

describe("DailyExportCard", () => {
  afterEach(() => {
    document.body.innerHTML = "";
    download.mockReset();
  });

  it("downloads one file named with today's date when there is data", async () => {
    await press(repos({ wellness: [{ day: "2026-12-03", weight_kg: 70 }] }));
    expect(download).toHaveBeenCalledTimes(1);
    expect(download.mock.calls[0]![1]).toMatch(/^wydolni-dane-dzienne-\d{4}-\d{2}-\d{2}\.csv$/);
  });

  it("says there is nothing to download instead of saving an empty file", async () => {
    const host = await press(repos());
    expect(download).not.toHaveBeenCalled();
    expect(host.textContent).toContain("Nie ma jeszcze wpisów");
  });

  it("shows an error when reading fails", async () => {
    const host = await press(repos({ fail: true }));
    expect(download).not.toHaveBeenCalled();
    expect(host.querySelector("[role=alert]")?.textContent).toContain("Nie udało się");
  });
});
