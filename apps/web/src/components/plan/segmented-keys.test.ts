import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { Segmented } from "./Segmented";
import { segmentedTarget } from "./segmented-keys";

describe("segmentedTarget (#1109)", () => {
  it("strzałki przechodzą cyklicznie", () => {
    expect(segmentedTarget("ArrowRight", 0, 3)).toBe(1);
    expect(segmentedTarget("ArrowDown", 2, 3)).toBe(0);
    expect(segmentedTarget("ArrowLeft", 0, 3)).toBe(2);
    expect(segmentedTarget("ArrowUp", 2, 3)).toBe(1);
  });
  it("Home/End skaczą na krańce, inne klawisze są ignorowane", () => {
    expect(segmentedTarget("Home", 2, 4)).toBe(0);
    expect(segmentedTarget("End", 0, 4)).toBe(3);
    expect(segmentedTarget("Tab", 1, 4)).toBeNull();
    expect(segmentedTarget("a", 1, 4)).toBeNull();
    expect(segmentedTarget("ArrowRight", 0, 0)).toBeNull();
  });
  it("bez wybranej opcji strzałka liczy od pierwszej", () => {
    expect(segmentedTarget("ArrowRight", -1, 3)).toBe(1);
  });
});

describe("Segmented — roving tabindex", () => {
  const options = [
    { value: "a", label: "A" },
    { value: "b", label: "B" },
    { value: "c", label: "C" },
  ];
  const tabIndexes = (value: string) =>
    [...renderToStaticMarkup(createElement(Segmented, { label: "x", options, value, onChange: () => undefined })).matchAll(/tabindex="(-?\d)"/g)].map((m) => m[1]);

  it("w grupie jest jeden Tab-stop: wybrana opcja", () => {
    expect(tabIndexes("b")).toEqual(["-1", "0", "-1"]);
  });
  it("bez dopasowanej wartości Tab wchodzi na pierwszą opcję", () => {
    expect(tabIndexes("zzz")).toEqual(["0", "-1", "-1"]);
  });
});
