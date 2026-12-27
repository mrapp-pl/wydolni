// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RowChangedError } from "@wydolni/data/collection";
import { catalogUnitId, type PlanDayRow } from "@wydolni/data/plan";

const update = vi.fn();
const remove = vi.fn();
vi.mock("./data", () => ({ repos: () => ({ plan: { setStatus: vi.fn(), remove, update } }) }));

import type { Athlete } from "./data";
import { DayForm, type DayFormOutcome, type DayFormValue } from "./DayForm";
import { unitPaceText } from "./format";
import { PlanDayCard } from "./PlanDayCard";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const athlete = { level: "B", zones: { t10k: 270, hr: null } } as unknown as Athlete;
const row = {
  id: "d1", day: "2026-12-22", status: "planned", updated_at: "v1", race_id: null, catalog_unit_id: catalogUnitId("E1"), title: "Bieg", description: "Własny opis",
  planned_distance_m: 14_250, planned_duration_s: null, athlete_note: null, coach_note: null,
} as unknown as PlanDayRow;

let host: HTMLElement;
const button = (text: string) => [...host.querySelectorAll("button")].find((b) => b.textContent?.trim() === text)!;
const field = (label: string) => document.getElementById([...host.querySelectorAll("label")].find((l) => l.textContent?.startsWith(label))!.htmlFor) as HTMLInputElement;
async function type(el: HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement, value: string) {
  await act(async () => {
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), "value")!.set!.call(el, value);
    el.dispatchEvent(new Event(el instanceof HTMLSelectElement ? "change" : "input", { bubbles: true }));
  });
}
async function submit() {
  await act(async () => host.querySelector("form")!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })));
}

beforeEach(() => {
  host = document.createElement("div");
  document.body.append(host);
});
afterEach(() => {
  document.body.innerHTML = "";
  update.mockReset();
  remove.mockReset();
});

describe("DayForm for a coach", () => {
  async function open(onSave: (v: DayFormValue, another: boolean) => Promise<DayFormOutcome>, zonesShared = true, who = athlete, freeDays?: (day: string) => string[]) {
    await act(async () =>
      createRoot(host).render(
        <DayForm isNew initial={{ day: "2026-12-22" }} coach={{ today: "2026-12-22", athlete: who, zonesShared, freeDays }} currentText="Bieg 12 km" onSave={onSave} onCancel={() => {}} />,
      ),
    );
  }

  it("shows the athlete's paces for the chosen unit; without access says why they are missing", async () => {
    await open(async () => "saved");
    expect(host.textContent).toContain(unitPaceText("E1", 270)!);
    document.body.innerHTML = "";
    host = document.createElement("div");
    document.body.append(host);
    await open(async () => "saved", false, { level: "B", zones: { t10k: null, hr: null } } as unknown as Athlete);
    expect(host.textContent).toContain("Nie masz dostępu do stref sportowca");
  });

  it("does not save a past date or an unreadable amount and marks the fields", async () => {
    const onSave = vi.fn(async () => "saved" as const);
    await open(onSave);
    await type(field("Dzień"), "2026-12-21");
    await submit();
    expect(onSave).not.toHaveBeenCalled();
    expect(host.querySelectorAll("[aria-invalid=true]")).toHaveLength(2);
    expect(host.textContent).toContain("Wybierz dzisiejszy albo późniejszy dzień.");
  });

  it("saves time instead of distance, date and own description", async () => {
    const onSave = vi.fn<(v: DayFormValue, another: boolean) => Promise<DayFormOutcome>>(async () => "saved");
    await open(onSave);
    await act(async () => [...host.querySelectorAll<HTMLElement>("button, input[type=radio], [role=radio]")].find((b) => (b.textContent || b.closest("label")?.textContent) === "Czas")!.click());
    await type(field("Minuty"), "45");
    await type(field("Dzień"), "2026-12-24");
    await type(field("Opis treningu"), " 3×10 min ");
    await submit();
    expect(onSave).toHaveBeenCalledWith({ workout: { unit: "E1", kind: "min", amount: "45" }, note: "", day: "2026-12-24", description: "3×10 min" }, true);
  });

  it("typing sessions one after another: focus on the unit, then the distance; Enter asks for the next one", async () => {
    const onSave = vi.fn<(v: DayFormValue, another: boolean) => Promise<DayFormOutcome>>(async () => "saved");
    await open(onSave);
    expect(document.activeElement).toBe(field("Jednostka"));
    const stops = [...host.querySelectorAll("select, input, textarea, button")];
    expect(stops.indexOf(field("Kilometry"))).toBe(stops.indexOf(field("Jednostka")) + 1);
    await type(field("Kilometry"), "9");
    await act(async () => button("Zapisz i zamknij").click());
    expect(onSave).toHaveBeenLastCalledWith(expect.objectContaining({ day: "2026-12-22" }), false);
    await submit();
    expect(onSave).toHaveBeenLastCalledWith(expect.anything(), true);
  });

  it("free days of the week are one tap away", async () => {
    await open(async () => "saved", true, athlete, () => ["2026-12-23", "2026-12-26"]);
    const chips = [...host.querySelectorAll<HTMLElement>('[role="group"][aria-label="Wolne dni tego tygodnia"] button')];
    expect(chips.map((c) => c.textContent)).toEqual(["wt. 22", "śr. 23", "sob. 26"]);
    await act(async () => chips[2]!.click());
    expect(field("Dzień").value).toBe("2026-12-26");
  });

  it("a day changed meanwhile: the form stays with the typed values and shows the current version", async () => {
    await open(async () => "changed");
    await type(field("Kilometry"), "9");
    await submit();
    expect(host.textContent).toContain("Teraz w planie: Bieg 12 km.");
    expect(field("Kilometry").value).toBe("9");
  });

  it("a failed save says so", async () => {
    await open(async () => {
      throw new Error("offline");
    });
    await type(field("Kilometry"), "9");
    await submit();
    expect(host.querySelector('[role="alert"]')?.textContent).toContain("Nie udało się zapisać zmiany");
  });
});

describe("the athlete's plan day shared with a coach", () => {
  const onChanged = vi.fn();
  const open = async () => {
    onChanged.mockReset();
    await act(async () => createRoot(host).render(<PlanDayCard row={row} athlete={athlete} executedKm={null} onChanged={onChanged} />));
  };

  it("adding only a note leaves the workout, its description and rounding alone", async () => {
    await open();
    await act(async () => button("Edytuj").click());
    await type(field("Notatka"), "Bolała łydka");
    await submit();
    expect(update).toHaveBeenCalledWith("d1", { athlete_note: "Bolała łydka" }, undefined);
  });

  it("a new distance is saved against the seen version; a coach's change stops it", async () => {
    update.mockRejectedValue(new RowChangedError("plan_days"));
    await open();
    await act(async () => button("Edytuj").click());
    await type(field("Kilometry"), "9");
    await submit();
    expect(update).toHaveBeenCalledWith("d1", expect.objectContaining({ planned_distance_m: 9000 }), row);
    expect(onChanged).toHaveBeenCalled();
    expect(host.textContent).toContain("Ten trening zmienił się w międzyczasie");
  });

  it("deleting a day the coach has just changed keeps it and says so", async () => {
    remove.mockRejectedValue(new RowChangedError("plan_days"));
    await open();
    await act(async () => button("Usuń").click());
    const confirm = [...host.querySelectorAll("button")].filter((b) => b.textContent?.trim().startsWith("Usuń")).at(-1)!;
    if (remove.mock.calls.length === 0) await act(async () => confirm.click());
    expect(remove).toHaveBeenCalledWith("d1", row);
    expect(host.textContent).toContain("więc zostaje w planie");
  });
});
