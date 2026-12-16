import { describe, expect, it } from "vitest";
import { planPickedFiles } from "./picked-files";

const MB = 1024 * 1024;

describe("planPickedFiles", () => {
  it("no limits: reads everything", () => {
    expect(planPickedFiles([{ name: "a.json", size: 5 * MB }, { name: "b.zip", size: null }])).toEqual(["read", "read"]);
  });
  it("refuses ZIPs, big and unknown-size files before reading", () => {
    const limits = { maxFileBytes: 20 * MB, maxTotalBytes: 20 * MB, refuseZip: true };
    expect(planPickedFiles([{ name: "takeout-20261215.ZIP", size: 1500 * MB }, { name: "sleep-1.json", size: 25 * MB }, { name: "weight-1.json", size: null }, { name: "sleep-2.json", size: MB }], limits)).toEqual([
      "zip",
      "too_big",
      "too_big",
      "read",
    ]);
  });
  it("stops reading once the total is used up, keeps smaller later files that still fit", () => {
    const limits = { maxTotalBytes: 10 * MB };
    expect(planPickedFiles([{ name: "a", size: 6 * MB }, { name: "b", size: 6 * MB }, { name: "c", size: 3 * MB }], limits)).toEqual(["read", "too_big", "read"]);
  });
});
