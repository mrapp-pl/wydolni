// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { PlanDayRow } from "@wydolni/data/plan";

vi.mock("./data", () => ({ repos: () => ({ plan: { setStatus: vi.fn(), remove: vi.fn(), update: vi.fn() } }) }));

import { PlanDayCard } from "./PlanDayCard";
import type { Athlete } from "./data";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const athlete = { zones: { t10k: null, hr: null } } as unknown as Athlete;
const planned = { id: "d1", status: "planned", race_id: null, catalog_unit_id: null, athlete_note: null, description: null } as unknown as PlanDayRow;

async function render(row: PlanDayRow, props: Partial<Parameters<typeof PlanDayCard>[0]>) {
  const host = document.createElement("div");
  document.body.append(host);
  await act(async () => createRoot(host).render(<PlanDayCard row={row} athlete={athlete} executedKm={null} onChanged={vi.fn()} {...props} />));
  return host;
}

describe("plan day — move to another day (#1973)", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("offers the free days and reports the chosen one", async () => {
    const onMove = vi.fn();
    const host = await render(planned, {
      moveTargets: [
        { date: "2026-12-11", flag: "ok" },
        { date: "2026-12-12", flag: "adjacent-hard" },
      ],
      onMove,
    });
    const select = host.querySelector<HTMLSelectElement>('select[aria-label="Przenieś na inny dzień"]')!;
    expect([...select.options].map((o) => o.value)).toEqual(["", "2026-12-11", "2026-12-12"]);
    expect(select.options[2]!.textContent).toContain("obok mocnego treningu");
    await act(async () => {
      select.value = "2026-12-11";
      select.dispatchEvent(new Event("change", { bubbles: true }));
    });
    expect(onMove).toHaveBeenCalledWith("2026-12-11");
  });

  it("says so when no day is free, and shows nothing without the move props or for a done day", async () => {
    expect((await render(planned, { moveTargets: [], onMove: vi.fn() })).textContent).toContain("brak wolnych dni");
    document.body.innerHTML = "";
    expect((await render(planned, {})).querySelector('select[aria-label="Przenieś na inny dzień"]')).toBeNull();
    document.body.innerHTML = "";
    const done = { ...planned, status: "done" } as PlanDayRow;
    const host = await render(done, { moveTargets: [{ date: "2026-12-11", flag: "ok" }], onMove: vi.fn() });
    expect(host.querySelector('select[aria-label="Przenieś na inny dzień"]')).toBeNull();
  });
});
