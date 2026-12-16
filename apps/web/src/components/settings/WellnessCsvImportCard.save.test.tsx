// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";
import { memoryStore } from "@wydolni/data/store";
import { createWellnessRepo } from "@wydolni/data/wellness";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const store = memoryStore();
vi.mock("@/lib/data", () => ({ getStore: () => store }));

import { WellnessCsvImportCard } from "./WellnessCsvImportCard";

const settle = () => act(async () => void (await new Promise((r) => setTimeout(r, 30))));

// #2233: steps shown in the preview must also be saved (the card uses the shared core mapping, like the phone).
describe("WellnessCsvImportCard save", () => {
  it("saves steps, weight and readiness from the file", async () => {
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    await act(async () => root.render(<WellnessCsvImportCard />));
    const input = host.querySelector<HTMLInputElement>('[data-testid="wellness-csv-input"]')!;
    const file = new File(["Data;Waga;Kroki;Gotowość (1–10)\n2026-12-10;74,2;10500;8\n"], "kroki.csv", { type: "text/csv" });
    Object.defineProperty(input, "files", { value: [file] });
    await act(async () => void input.dispatchEvent(new Event("change", { bubbles: true })));
    await settle();
    const save = [...host.querySelectorAll<HTMLButtonElement>("button")].find((b) => b.textContent?.startsWith("Zapisz"));
    expect(save).toBeDefined();
    await act(async () => void save!.click());
    await settle();
    const [row] = await createWellnessRepo(store).range("2026-12-10", "2026-12-10");
    expect(row).toMatchObject({ day: "2026-12-10", steps: 10500, weight_kg: 74.2, readiness: 8 }); // readiness: #2235
    act(() => root.unmount());
  });
});
