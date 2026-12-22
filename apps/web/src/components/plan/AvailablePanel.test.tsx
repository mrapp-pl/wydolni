// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { PlanDayRow } from "@wydolni/data/plan";

const update = vi.fn(async () => ({}));
const row = (id: string, day: string, km: number) => ({ id, day, status: "planned", race_id: null, catalog_unit_id: null, athlete_note: null, title: "Bieg", planned_distance_m: km * 1000, planned_duration_s: null });
// 2026-12-02 to środa; tydzień: wt, czw, sob, nd.
const rows = [row("a", "2026-12-03", 6), row("b", "2026-12-05", 8), row("c", "2026-12-06", 14)] as unknown as PlanDayRow[];
vi.mock("./data", () => ({ repos: () => ({ plan: { listRange: async () => rows, applyPatches: async (items: { row: { id: string }; patch: object }[]) => items.forEach((i) => void (update as (id: string, patch: object) => unknown)(i.row.id, i.patch)) } }) }));

import { AvailablePanel } from "./AvailablePanel";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("AvailablePanel", () => {
  afterEach(() => {
    document.body.innerHTML = "";
    update.mockClear();
  });

  it("pokazuje podgląd, a po akceptacji pomija nadmiarowy trening przy domyślnych 2 treningach", async () => {
    const host = document.createElement("div");
    document.body.append(host);
    const onApplied = vi.fn();
    await act(async () => createRoot(host).render(<AvailablePanel today="2026-12-02" onApplied={onApplied} />));
    await act(async () => host.querySelector<HTMLButtonElement>("button")!.click());
    await act(async () => {
      await Promise.resolve();
    });
    expect(host.textContent).toContain("nadal postęp");
    expect(update).not.toHaveBeenCalled();
    const apply = [...host.querySelectorAll("button")].find((b) => b.textContent === "Zastosuj zmiany")!;
    await act(async () => apply.click());
    const skipped = update.mock.calls.map((c) => (c as unknown[])[0]);
    expect(skipped).toEqual(["c"]);
    expect(onApplied).toHaveBeenCalled();
  });
});
