// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { WaterStrip } from "./WaterStrip";
import type { DayData, DayModel } from "./model";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLElement | null = null;
let root: Root | null = null;
function mount(waterRows: { day: string; ml: number }[]): HTMLElement {
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  const data = {
    day: "2026-12-08",
    waterRows,
    trainingDates: [],
  } as unknown as DayData;
  const model = { waterTargetMl: 2000 } as unknown as DayModel;
  act(() => root?.render(<WaterStrip data={data} model={model} />));
  return host;
}
afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  host = root = null;
});

describe("WaterStrip", () => {
  it("shows one calm line instead of seven empty blocks when there is no entry", () => {
    const el = mount([]);
    expect(el.querySelector("[data-testid=water-strip-empty]")).not.toBeNull();
    expect(el.querySelectorAll("ol li")).toHaveLength(0);
  });

  it("shows the seven-day chart once any day has an entry", () => {
    const el = mount([{ day: "2026-12-07", ml: 1500 }]);
    expect(el.querySelector("[data-testid=water-strip-empty]")).toBeNull();
    expect(el.querySelectorAll("ol li")).toHaveLength(7);
  });
});
