// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { PlanDayRow } from "@wydolni/data/plan";

const update = vi.fn(async () => ({}));
const rows = [
  { id: "a", day: "2026-12-03", status: "planned", race_id: null, catalog_unit_id: null, athlete_note: null, title: "Bieg", planned_distance_m: 6000, planned_duration_s: null },
  { id: "b", day: "2026-12-05", status: "planned", race_id: null, catalog_unit_id: null, athlete_note: null, title: "Bieg", planned_distance_m: 8000, planned_duration_s: null },
] as unknown as PlanDayRow[];
vi.mock("./data", () => ({ repos: () => ({ plan: { listRange: async () => rows, applyPatches: async (items: { row: { id: string }; patch: object }[]) => items.forEach((i) => void (update as (id: string, patch: object) => unknown)(i.row.id, i.patch)) } }) }));

import { PausePanel } from "./PausePanel";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("PausePanel", () => {
  afterEach(() => {
    document.body.innerHTML = "";
    update.mockClear();
  });

  it("pokazuje podgląd i po akceptacji przesuwa treningi o czas pauzy", async () => {
    const host = document.createElement("div");
    document.body.append(host);
    const onApplied = vi.fn();
    await act(async () => createRoot(host).render(<PausePanel today="2026-12-02" onApplied={onApplied} />));
    await act(async () => host.querySelector<HTMLButtonElement>("button")!.click());
    await act(async () => {
      await Promise.resolve();
    });
    expect(host.textContent).toContain("Przesunę 2 treningi");
    const apply = [...host.querySelectorAll("button")].find((b) => b.textContent === "Zastosuj zmiany")!;
    await act(async () => apply.click());
    expect(update).toHaveBeenCalledWith("a", expect.objectContaining({ day: "2026-12-10" }));
    expect(update).toHaveBeenCalledWith("b", expect.objectContaining({ day: "2026-12-12" }));
    expect(onApplied).toHaveBeenCalled();
  });
});
