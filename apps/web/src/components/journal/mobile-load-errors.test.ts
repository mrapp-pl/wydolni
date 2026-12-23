// Source-level guards for the phone screens (the mobile app has no component test runner).
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

// The mobile app has no component test runner, so this source guard protects the Trends screen
// contract (issue #1613): a failed activities load must reach `useLocalData` (-> LoadErrorState with
// retry) instead of being swallowed into an empty list that looks like "no data".
const read = (rel: string) => readFileSync(fileURLToPath(new URL(rel, import.meta.url)), "utf8");

describe("phone Trends load errors", () => {
  const src = read("../../../../mobile/src/app/trendy.tsx");
  it("does not swallow repository failures", () => {
    expect(src).not.toMatch(/Repo\.list\(\)\.catch/);
    expect(src).not.toMatch(/\.catch\(\(\) => \[\]\)/);
  });
  it("shows the retry error state when loading failed", () => {
    expect(src).toMatch(/failed \? <LoadErrorState onRetry=\{reload\}/);
  });
});

describe("phone best efforts card (#1618)", () => {
  const screen = read("../../../../mobile/src/components/journal/ActivityDetailScreen.tsx");
  it("uses the same core computation and the same Strava exclusion as the web card", () => {
    const web = read("./BestEffortsCard.tsx");
    for (const src of [screen, web]) {
      expect(src).toContain('from "@wydolni/core/best-efforts"');
      expect(src).toMatch(/source [!=]== "strava"/);
    }
  });
  it("shows a short note instead of a blank block when there are no efforts", () => {
    expect(screen).toContain("journal.efforts.empty");
  });
});
