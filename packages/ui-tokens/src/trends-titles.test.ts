import { expect, it } from "vitest";
import { plGoals } from "./i18n/pl-goals";

// Trends had two cards called "Ten miesiąc na tle poprzedniego" with different numbers for the same kilometres.
it("every Trends card has its own title", () => {
  const titles = Object.values(plGoals.trends).flatMap((v) => (typeof v === "object" && "title" in v ? [String(v.title)] : []));
  expect(titles.length).toBeGreaterThan(5);
  expect(titles.filter((x, i) => titles.indexOf(x) !== i)).toEqual([]);
});
