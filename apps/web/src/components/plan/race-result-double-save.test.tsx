// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import type { RaceRow } from "@wydolni/data/races";
import { t } from "@wydolni/ui-tokens/i18n";

const setResult = vi.hoisted(() => vi.fn(() => new Promise(() => {})));
vi.mock("./data", async (original) => ({ ...(await original<object>()), repos: () => ({ races: { setResult } }) }));

import { ResultForm } from "./RacesView";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const race = { id: "r1", name: "Bieg testowy", race_date: "2026-11-29", distance_m: 10000, status: "planned", pacing_plan: null } as unknown as RaceRow;

it("saves a race result once on a double click", async () => {
  const host = document.createElement("div");
  document.body.append(host);
  await act(async () => createRoot(host).render(<ResultForm race={race} result={null} fallbackRange={null} onSaved={vi.fn()} />));
  await act(async () => {
    const time = host.querySelector("input")!;
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(time, "45:00");
    time.dispatchEvent(new Event("input", { bubbles: true }));
  });
  const save = [...host.querySelectorAll("button")].find((b) => b.textContent === t("races.result.save"))!;
  await act(async () => save.click());
  await act(async () => save.click());
  expect(setResult).toHaveBeenCalledTimes(1);
});
