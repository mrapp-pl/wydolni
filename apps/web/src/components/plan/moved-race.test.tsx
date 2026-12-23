// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { RaceRow } from "@wydolni/data/races";
import type { Athlete } from "./data";
import { RaceCard } from "./RacesView";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const race = { id: "r1", name: "Połówka", race_date: "2027-03-07", distance_m: 21097.5, priority: "A", status: "planned", goal_time_s: null, pacing_plan: null } as unknown as RaceRow;

async function show(planDay: string | null, over: Partial<RaceRow> = {}, today = "2026-12-23") {
  const host = document.createElement("div");
  document.body.append(host);
  await act(async () => createRoot(host).render(<RaceCard race={{ ...race, ...over }} today={today} targetS={null} hrmax={null} result={null} athlete={{} as Athlete} planDay={planDay} onEdit={vi.fn()} onChanged={vi.fn()} />));
  return { text: host.textContent ?? "", link: (name: string) => [...host.querySelectorAll("a")].find((a) => a.textContent === name)?.getAttribute("href") };
}

describe("RaceCard — a race moved after the plan was made", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("says that the plan has the old date and leads to a new plan", async () => {
    const moved = await show("2027-03-21");
    expect(moved.text).toContain("W planie ten start jest nadal 21 marca.");
    expect(moved.link("Ułóż plan od nowa")).toBe("/app/plan#blok-r1");
    // a B race has no plan of its own: the generator opens with the main race
    expect((await show("2027-03-21", { priority: "B" })).link("Ułóż plan od nowa")).toBe("/app/plan#blok");
  });

  it("in the last week it opens the plan, because a new block no longer fits", async () => {
    expect((await show("2027-03-21", {}, "2027-03-02")).link("Otwórz plan")).toBe("/app/plan");
  });

  it("before deleting a race it says that its day stays in the plan", async () => {
    HTMLDialogElement.prototype.showModal ||= function (this: HTMLDialogElement) { this.setAttribute("open", ""); };
    const question = async (planDay: string | null) => {
      await show(planDay);
      const host = document.body.lastElementChild!;
      await act(async () => [...host.querySelectorAll("button")].find((b) => b.textContent === "Usuń")!.click());
      return host.querySelector("dialog")?.textContent;
    };
    expect(await question("2027-03-07")).toContain("Dzień 7 marca zostanie w planie");
    expect(await question(null)).not.toContain("w planie");
  });

  it("says nothing when the dates agree or the race is not in the plan", async () => {
    expect((await show("2027-03-07")).text).not.toContain("W planie ten start");
    expect((await show(null)).text).not.toContain("W planie ten start");
  });
});
