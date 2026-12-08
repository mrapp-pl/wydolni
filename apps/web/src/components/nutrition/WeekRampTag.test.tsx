// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { WeekRampTag } from "./WeekRampTag";
import type { Repos } from "./model";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

// Today = Wed 2026-12-09; the plan week is Mon 2026-12-07..Sun 2026-12-13.
const act1 = (local_date: string, minutes: number) => ({ local_date, duration_s: minutes * 60, rpe: 5, sport: "run" });
// Weekly load (minutes × RPE 5): 150, 175, 200, 225 — each week more than 10% above the one before.
const history = [
  act1("2026-11-10", 30),
  act1("2026-11-17", 35),
  act1("2026-11-24", 35),
  act1("2026-11-26", 5),
  act1("2026-12-01", 45),
];
const day = (d: string, minutes: number | null, status = "planned") => ({ day: d, planned_duration_s: minutes === null ? null : minutes * 60, catalog_unit_id: null, race_id: null, status });

function repos(plan: ReturnType<typeof day>[] | null, activities = history): Repos {
  return { nutrition: { activitiesBetween: async () => activities, planDaysBetween: async () => plan } } as unknown as Repos;
}

async function render(r: Repos, focus: string, today = "2026-12-09") {
  const host = document.createElement("div");
  document.body.append(host);
  await act(async () => createRoot(host).render(<WeekRampTag repos={r} focus={focus} today={today} />));
  return host;
}

describe("WeekRampTag (#1382)", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("shows the ramp hint with a link to the plan when the planned week is a third rise", async () => {
    // Planned: 3 × 65 min × RPE 4 (no unit) = 780 → far above 200 → ramping.
    const host = await render(repos([day("2026-12-08", 65), day("2026-12-10", 65), day("2026-12-12", 65)]), "2026-12-09");
    const tag = host.querySelector('[data-testid="week-ramp-tag"]');
    expect(tag?.textContent).toContain("rozważ spokojniejszy tydzień");
    expect(tag?.querySelector("a")?.getAttribute("href")).toBe("/app/plan");
    expect(tag?.textContent).toMatch(/Plan na ten tydzień: \+\d+% obciążenia/);
  });

  it("stays silent when a planned session has no duration", async () => {
    const host = await render(repos([day("2026-12-08", 65), day("2026-12-10", null)]), "2026-12-09");
    expect(host.querySelector('[data-testid="week-ramp-tag"]')).toBeNull();
  });

  it("stays silent for weeks other than the current one", async () => {
    const host = await render(repos([day("2026-12-15", 65), day("2026-12-17", 65)]), "2026-12-16");
    expect(host.querySelector('[data-testid="week-ramp-tag"]')).toBeNull();
  });

  it("stays silent without a plan or without history", async () => {
    expect((await render(repos(null), "2026-12-09")).querySelector('[data-testid="week-ramp-tag"]')).toBeNull();
    expect((await render(repos([day("2026-12-08", 65)], []), "2026-12-09")).querySelector('[data-testid="week-ramp-tag"]')).toBeNull();
  });
});
