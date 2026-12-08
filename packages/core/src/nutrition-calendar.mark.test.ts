import { describe, expect, it } from "vitest";
import { statusMark } from "./nutrition-calendar";

describe("statusMark", () => {
  it("gives each closed logged status its own shape", () => {
    expect(statusMark({ logged: true, open: false, status: "onTarget" })).toBe("✓");
    expect(statusMark({ logged: true, open: false, status: "under" })).toBe("↓");
    expect(statusMark({ logged: true, open: false, status: "over" })).toBe("↑");
  });

  it("marks nothing for an unlogged, open or status-less day", () => {
    expect(statusMark({ logged: false, open: false, status: null })).toBe("");
    expect(statusMark({ logged: true, open: true, status: "under" })).toBe("");
    expect(statusMark({ logged: true, open: false, status: null })).toBe("");
  });
});
