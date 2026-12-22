// @vitest-environment jsdom
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { act, type ReactElement } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";
import { memoryStore } from "@wydolni/data/store";
import { createWellnessRepo } from "@wydolni/data/wellness";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const store = memoryStore();
vi.mock("@/lib/data", () => ({ getStore: () => store }));

import { GarminImportCard } from "./GarminImportCard";
import { WellnessCsvImportCard } from "./WellnessCsvImportCard";

const settle = () => act(async () => void (await new Promise((r) => setTimeout(r, 30))));

/** Picks the file, waits for the preview, clicks "Zapisz"; returns the preview text. */
async function importFile(card: ReactElement, inputId: string, file: File): Promise<string> {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  await act(async () => root.render(card));
  const input = host.querySelector<HTMLInputElement>(`[data-testid="${inputId}"]`)!;
  Object.defineProperty(input, "files", { value: [file] });
  await act(async () => void input.dispatchEvent(new Event("change", { bubbles: true })));
  await settle();
  const text = host.textContent ?? "";
  const save = [...host.querySelectorAll<HTMLButtonElement>("button")].find((b) => b.textContent?.startsWith("Zapisz"))!;
  await act(async () => void save.click());
  await settle();
  act(() => root.unmount());
  return text;
}

// What the preview shows is what gets saved (#2248).
describe("health import cards save every previewed field", () => {
  it("wellness CSV: steps and the daily ratings too (#2233, #2235, #2240)", async () => {
    const csv = "Data;Waga;Kroki;Gotowość (1–10);Jakość snu;Nastrój;Energia\n2026-12-10;74,25;10500;8;4;3;5\n";
    const text = await importFile(<WellnessCsvImportCard />, "wellness-csv-input", new File([csv], "dane.csv", { type: "text/csv" }));
    expect(text).toContain("Dni z danymi — waga: 1 · kroki: 1 · gotowość: 1 · jakość snu: 1 · nastrój: 1 · energia: 1.");
    const [row] = await createWellnessRepo(store).range("2026-12-10", "2026-12-10");
    expect(row).toMatchObject({ weight_kg: 74.25, steps: 10500, readiness: 8, sleep_quality: 4, mood: 3, energy: 5, source: "health" });
  });

  it("Garmin: the same mapping with its own source", async () => {
    const json = JSON.stringify([{ calendarDate: "2026-12-11", restingHeartRate: 48 }]);
    const text = await importFile(<GarminImportCard />, "garmin-file-input", new File([json], "UDSFile_2026.json", { type: "application/json" }));
    expect(text).toContain("Dni z danymi — tętno spoczynkowe: 1.");
    const [row] = await createWellnessRepo(store).range("2026-12-11", "2026-12-11");
    expect(row).toMatchObject({ resting_hr: 48, source: "garmin" });
  });
});

describe("guard: no import card builds the saved values field by field (#2248)", () => {
  const root = join(process.cwd(), "../..");
  for (const dir of ["apps/web/src/components/settings", "apps/mobile/src/components/settings"]) {
    for (const file of readdirSync(join(root, dir)).filter((f) => f.endsWith("ImportCard.tsx"))) {
      const source = readFileSync(join(root, dir, file), "utf8");
      if (!source.includes("createWellnessRepo")) continue;
      it(`${dir}/${file}`, () => {
        expect(source).toContain("wellnessValuesFromRow(row)");
        expect(source).not.toMatch(/values\.\w+ = row\./);
      });
    }
  }
});
