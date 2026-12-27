import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { addDays } from "@wydolni/core/calendar";
import type { GoalsData } from "./model";

vi.mock("./model", () => ({ goalRepos: () => ({}) }));

import { SimpleGoals } from "./SimpleGoals";

it("this morning's few steps do not lower the week's average or count as a missed day", () => {
  const today = "2026-12-23";
  const days = Array.from({ length: 7 }, (_, i) => ({ day: addDays(today, -i), steps: i === 0 ? 300 : 9000, sleepHours: null }));
  const goals = { data: { days }, active: [{ id: "g1", kind: "steps", target_value: 8000 }], habits: [], weekKm: 0, races: [] } as unknown as GoalsData;
  const html = renderToStaticMarkup(<SimpleGoals goals={goals} today={today} onChanged={() => {}} health />);
  expect(html).toContain("średnio 9000 z ostatnich 7 dni");
  expect(html).toContain("6 z 6 dni z celem");
});
