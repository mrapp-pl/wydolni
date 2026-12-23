// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { catalogUnitId, type PlanDayRow } from "@wydolni/data/plan";
import type { Athlete } from "@/components/plan/data";
import { seriousViolations } from "@/test/axe";
import { HubPlanDay } from "./HubPlanDay";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const athlete = { level: "B", zones: { t10k: 270, hr: null } } as unknown as Athlete;
const day = (over: Partial<PlanDayRow> = {}) =>
  ({
    id: "d1", day: "2026-12-24", status: "planned", updated_at: "v1", race_id: null, catalog_unit_id: catalogUnitId("E1"), title: "Bieg", description: null,
    planned_distance_m: 10_000, planned_duration_s: null, athlete_note: null, coach_note: null, hr_limit: null, ...over,
  }) as unknown as PlanDayRow;

let host: HTMLElement;
let root: ReturnType<typeof createRoot>;
const onCopy = vi.fn();
const onSaveNote = vi.fn<(note: string) => Promise<void>>();
const button = (text: string) => [...host.querySelectorAll("button")].find((b) => b.textContent?.trim() === text);
const field = () => host.querySelector("textarea");
const click = (text: string) => act(async () => button(text)!.click());

async function render(row: PlanDayRow, access: { canNote?: boolean; canEdit?: boolean; editing?: boolean; executedKm?: number; runHref?: string } = {}) {
  await act(async () =>
    root.render(
      <HubPlanDay
        row={row} what="czw. 24 grudnia, 10 km" coach={{ today: "2026-12-22", athlete, zonesShared: true }} executedKm={access.executedKm ?? null} runHref={access.runHref}
        canNote={access.canNote ?? true} canEdit={access.canEdit ?? true} editing={access.editing ?? false}
        onEdit={() => {}} onCopy={onCopy} onDirty={() => {}} onSaveWorkout={async () => "saved"} onRemove={async () => {}} onSaveNote={onSaveNote}
      />,
    ),
  );
}
async function type(value: string) {
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")!.set!.call(field(), value);
    field()!.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

beforeAll(() => {
  HTMLDialogElement.prototype.showModal ??= () => {};
});
beforeEach(() => {
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  onSaveNote.mockReset().mockResolvedValue();
});
afterEach(async () => {
  await act(async () => root.unmount());
  document.body.innerHTML = "";
});

describe("the day itself", () => {
  it("the coach's own description is open, with a working link; the catalog's stays folded", async () => {
    await render(day({ description: "6×1 km po 4:05\nhttps://example.com/film" }));
    expect(host.querySelector("details")).toBeNull();
    expect(host.querySelector('a[href="https://example.com/film"]')).not.toBeNull();
  });

  it("a day with a run: what was done, the way to the answer, one state instead of “Plan”", async () => {
    await render(day({ day: "2026-12-21" }), { executedKm: 10.2, runHref: "/run" });
    expect(host.textContent).toContain("Wykonano 10,2 km");
    expect(host.querySelector('a[href="/run"]')?.textContent).toBe("Zobacz trening i odpowiedz");
    expect([...host.querySelectorAll("span")].some((s) => s.textContent === "Plan")).toBe(false);
    expect(button("Edytuj")).toBeUndefined();
    await click("Kopiuj");
    expect(onCopy).toHaveBeenCalledOnce();
  });

  it("a session of a level-based plan: its own paces in the form, and what happens when the km do not hold it", async () => {
    const title = "5×1 km";
    const description = "Rozgrzewka ok. 2 km. 5×1 km, przerwa 1:00 truchtu. Schłodzenie ok. 2 km.";
    await render(day({ catalog_unit_id: catalogUnitId("P3"), title, description, intensity: "Q 5 km @4:31 · E @5:41–6:11" }), { editing: true });
    const text = () => host.querySelector("form")!.textContent!;
    const km = [...host.querySelectorAll("input")].find((i) => i.inputMode === "decimal")!;
    const amount = (value: string) =>
      act(async () => {
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(km, value);
        km.dispatchEvent(new Event("input", { bubbles: true }));
      });
    expect(field()!.value).toBe("");
    expect(text()).toContain("Q 4:31");
    expect(host.querySelector("select")!.selectedOptions[0]!.textContent).toBe("P3 — 5×1 km");
    await amount("12");
    expect(text()).toContain("Q 4:31");
    expect(text()).not.toContain("co najmniej");
    await amount("6");
    expect(text()).toContain("„5×1 km” z rozgrzewką i schłodzeniem potrzebuje co najmniej 8 km.");
    expect(text()).not.toContain("Q 4:31");
  });

  it("a race cannot be copied (it belongs to the athlete's list)", async () => {
    await render(day({ race_id: "r1", catalog_unit_id: null }));
    expect(button("Kopiuj")).toBeUndefined();
  });
});

describe("coach note on a plan day", () => {
  it("is closed by default; the button opens it with focus in the field", async () => {
    await render(day());
    expect(field()).toBeNull();
    expect(host.textContent).not.toContain("Sportowiec zobaczy ją");
    expect(button("Notatka")!.getAttribute("aria-expanded")).toBe("false");
    await click("Notatka");
    expect(document.activeElement).toBe(field());
    const opened = button("Notatka")!;
    expect(opened.getAttribute("aria-expanded")).toBe("true");
    expect(document.getElementById(opened.getAttribute("aria-controls")!)?.contains(field())).toBe(true);
    expect(host.textContent).toContain("Sportowiec zobaczy ją");
  });

  it("a saved note shows its text and can be changed", async () => {
    await render(day({ coach_note: "Płasko" }));
    expect(host.textContent).toContain("Od trenera: Płasko");
    await click("Notatka");
    expect(field()!.value).toBe("Płasko");
  });

  it("closing keeps the draft and says so, also while the workout is edited; cancel drops it", async () => {
    await render(day());
    await click("Notatka");
    await type("Szkic");
    await render(day(), { editing: true });
    expect([...host.querySelectorAll("textarea")].some((f) => f.value === "Szkic")).toBe(true);
    await render(day());
    await click("Notatka");
    expect(field()).toBeNull();
    expect(host.querySelector("[role=status]")?.textContent).toBe("Masz tu niezapisaną notatkę.");
    await click("Notatka");
    expect(field()!.value).toBe("Szkic");
    await click("Anuluj");
    expect(document.activeElement).toBe(button("Notatka"));
    expect(host.querySelector("[role=status]")?.textContent).toBe("");
    expect(onSaveNote).not.toHaveBeenCalled();
  });

  it("saving closes the field, announces it and returns the focus; a failure keeps the text", async () => {
    await render(day());
    await click("Notatka");
    await type("Płasko");
    onSaveNote.mockRejectedValueOnce(new Error("offline"));
    await click("Zapisz notatkę");
    expect(field()!.value).toBe("Płasko");
    expect(host.querySelector("[role=alert]")).not.toBeNull();
    await click("Zapisz notatkę");
    expect(onSaveNote).toHaveBeenLastCalledWith("Płasko");
    expect(field()).toBeNull();
    expect(host.querySelector("[role=status]")?.textContent).toBe("Notatka zapisana.");
    expect(document.activeElement).toBe(button("Notatka"));
  });

  it("without plan_write: the note is only text, no buttons", async () => {
    await render(day({ coach_note: "Płasko" }), { canNote: false, canEdit: false });
    expect(host.textContent).toContain("Od trenera: Płasko");
    for (const name of ["Edytuj", "Notatka", "Kopiuj", "Usuń"]) expect(button(name)).toBeUndefined();
  });

  it("axe: no serious violations closed or open", async () => {
    await render(day({ coach_note: "Płasko" }));
    expect(await seriousViolations(<div dangerouslySetInnerHTML={{ __html: host.innerHTML }} />)).toEqual([]);
    await click("Notatka");
    expect(await seriousViolations(<div dangerouslySetInnerHTML={{ __html: host.innerHTML }} />)).toEqual([]);
  });
});
