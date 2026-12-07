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
