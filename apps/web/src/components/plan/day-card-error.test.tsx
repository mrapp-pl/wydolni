// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { PlanDayRow } from "@wydolni/data/plan";

const setStatus = vi.fn(async () => {
  throw new Error("boom");
});
vi.mock("./data", () => ({ repos: () => ({ plan: { setStatus, remove: setStatus, update: vi.fn() } }) }));

import { PlanDayCard } from "./PlanDayCard";
import type { Athlete } from "./data";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const row = { id: "d1", status: "planned", catalog_unit_id: null, athlete_note: null, description: null } as unknown as PlanDayRow;
const athlete = { zones: { t10k: null, hr: null } } as unknown as Athlete;

describe("plan dnia — błąd zapisu (#1237)", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("po błędzie „Zrobione” pokazuje komunikat i nie odświeża", async () => {
    const host = document.createElement("div");
    document.body.append(host);
    const onChanged = vi.fn();
    await act(async () => createRoot(host).render(<PlanDayCard row={row} athlete={athlete} executedKm={null} onChanged={onChanged} />));
    await act(async () => host.querySelector<HTMLButtonElement>("button")!.click());
    expect(setStatus).toHaveBeenCalled();
    expect(host.querySelector('[role="alert"]')?.textContent).toContain("Nie udało się zapisać zmiany");
    expect(onChanged).not.toHaveBeenCalled();
  });
});
