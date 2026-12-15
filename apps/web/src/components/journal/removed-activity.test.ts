import { describe, expect, it } from "vitest";
import type { ActivityRow } from "@wydolni/data/activities";
import { rememberRemoved, takeRemoved } from "./removed-activity";

const a = { id: "a" } as unknown as ActivityRow;

describe("removed activity memory", () => {
  it("returns the workout inside the window, once", () => {
    rememberRemoved(a, null, 1000);
    expect(takeRemoved(3000)?.activity).toBe(a);
    expect(takeRemoved(3000)).toBeNull();
  });
  it("expires after the undo window", () => {
    rememberRemoved(a, null, 1000);
    expect(takeRemoved(1000 + 5000)).toBeNull();
  });
  it("is empty by default", () => {
    expect(takeRemoved()).toBeNull();
  });
});
