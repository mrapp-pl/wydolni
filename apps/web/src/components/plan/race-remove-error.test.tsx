// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { RaceRow } from "@wydolni/data/races";

const remove = vi.fn(async () => {
  throw new Error("boom");
});
vi.mock("./data", async (orig) => ({ ...(await orig<typeof import("./data")>()), repos: () => ({ races: { remove } }) }));

import { RaceCard } from "./RacesView";
import type { Athlete } from "./data";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const race = {
  id: "r1",
  name: "Półmaraton Testowy",
  race_date: "2027-04-10",
  distance_km: 21.0975,
  priority: "A",
  status: "planned",
  goal_time_s: null,
  pacing_plan: null,
} as unknown as RaceRow;

describe("usuwanie startu — błąd (#1239)", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("po błędzie pokazuje komunikat i nie odświeża listy", async () => {
    HTMLDialogElement.prototype.showModal ||= function (this: HTMLDialogElement) { this.setAttribute("open", ""); };
    HTMLDialogElement.prototype.close ||= function (this: HTMLDialogElement) { this.removeAttribute("open"); };
    const host = document.createElement("div");
    document.body.append(host);
    const onChanged = vi.fn();
    await act(async () =>
      createRoot(host).render(
        <RaceCard race={race} today="2026-11-30" prediction={null} hrmax={null} result={null} athlete={{} as Athlete} onEdit={vi.fn()} onChanged={onChanged} />,
      ),
    );
    const click = async (last: boolean) => {
      const found = [...host.querySelectorAll("button")].filter((b) => b.textContent === "Usuń");
      await act(async () => (last ? found[found.length - 1] : found[0])!.click());
    };
    await click(false);
    await click(true);
    expect(remove).toHaveBeenCalledWith("r1");
    expect(host.querySelector('[role="alert"]')?.textContent).toContain("Nie udało się usunąć startu");
    expect(onChanged).not.toHaveBeenCalled();
  });
});
