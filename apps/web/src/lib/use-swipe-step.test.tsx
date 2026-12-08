// @vitest-environment jsdom
import { createRoot } from "react-dom/client";
import { act } from "react";
import { describe, expect, it, vi } from "vitest";
import { blocksSwipe, useSwipeStep } from "./use-swipe-step";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function Probe({ onStep }: { onStep: (d: -1 | 1) => void }) {
  const swipe = useSwipeStep(onStep);
  return (
    <div data-testid="area" {...swipe}>
      <button type="button" data-testid="btn">
        ok
      </button>
      <input data-testid="field" />
    </div>
  );
}

function touch(target: Element, type: "touchstart" | "touchend", x: number, y: number) {
  const ev = new Event(type, { bubbles: true, cancelable: true }) as Event & { touches: unknown[]; changedTouches: unknown[] };
  const point = { clientX: x, clientY: y };
  ev.touches = type === "touchstart" ? [point] : [];
  ev.changedTouches = [point];
  target.dispatchEvent(ev);
}

async function setup() {
  const onStep = vi.fn();
  const host = document.createElement("div");
  document.body.append(host);
  await act(async () => createRoot(host).render(<Probe onStep={onStep} />));
  return { onStep, q: (id: string) => host.querySelector(`[data-testid="${id}"]`) as HTMLElement };
}

describe("useSwipeStep", () => {
  it("left swipe = next, right swipe = previous", async () => {
    const { onStep, q } = await setup();
    await act(async () => {
      touch(q("btn"), "touchstart", 200, 100);
      touch(q("btn"), "touchend", 100, 105);
    });
    expect(onStep).toHaveBeenLastCalledWith(1);
    await act(async () => {
      touch(q("btn"), "touchstart", 100, 100);
      touch(q("btn"), "touchend", 200, 90);
    });
    expect(onStep).toHaveBeenLastCalledWith(-1);
  });

  it("ignores short, diagonal and vertical drags", async () => {
    const { onStep, q } = await setup();
    await act(async () => {
      touch(q("area"), "touchstart", 100, 100);
      touch(q("area"), "touchend", 70, 100);
      touch(q("area"), "touchstart", 100, 100);
      touch(q("area"), "touchend", 0, 200);
      touch(q("area"), "touchstart", 100, 100);
      touch(q("area"), "touchend", 100, 300);
    });
    expect(onStep).not.toHaveBeenCalled();
  });

  it("does not start on a form field", async () => {
    const { onStep, q } = await setup();
    await act(async () => {
      touch(q("field"), "touchstart", 300, 100);
      touch(q("field"), "touchend", 100, 100);
    });
    expect(onStep).not.toHaveBeenCalled();
  });
});

describe("blocksSwipe", () => {
  it("blocks rows that scroll sideways and opted-out areas", () => {
    const row = document.createElement("div");
    row.style.overflowX = "auto";
    Object.defineProperty(row, "scrollWidth", { value: 500 });
    Object.defineProperty(row, "clientWidth", { value: 300 });
    const chip = document.createElement("span");
    row.append(chip);
    const root = document.createElement("div");
    root.append(row);
    expect(blocksSwipe(chip, root)).toBe(true);
    const plain = document.createElement("div");
    const inner = document.createElement("b");
    plain.append(inner);
    root.append(plain);
    expect(blocksSwipe(inner, root)).toBe(false);
    plain.setAttribute("data-no-swipe", "");
    expect(blocksSwipe(inner, root)).toBe(true);
  });
});
