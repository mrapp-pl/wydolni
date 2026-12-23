// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useDayDrag } from "./useDayDrag";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const DAYS = ["2026-12-07", "2026-12-08", "2026-12-09"];
let root: ReturnType<typeof createRoot> | null = null;
let onDrop = vi.fn<(from: string, to: string) => void>();

function Days({ movable }: { movable: string }) {
  const { drag, onPointerDown } = useDayDrag({ canDrag: (day) => day === movable, onDrop });
  return (
    <div onPointerDown={onPointerDown} data-drag={drag ? `${drag.from}>${drag.over ?? "-"}` : ""}>
      {DAYS.map((d) => (
        <button key={d} type="button" data-drag-day={d}>
          {d}
        </button>
      ))}
    </div>
  );
}

beforeEach(() => {
  vi.useFakeTimers();
  onDrop = vi.fn();
  const host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  act(() => root!.render(<Days movable={DAYS[0]!} />));
  // jsdom has no layout: every 100 px is one day.
  document.elementFromPoint = (x) => host.querySelectorAll("button")[Math.floor(x / 100)] ?? null;
});
afterEach(() => {
  act(() => root?.unmount());
  document.body.innerHTML = "";
  vi.useRealTimers();
});

const state = () => document.querySelector("[data-drag]")!.getAttribute("data-drag");
const fire = (type: string, x: number, pointerType: "mouse" | "touch", y = 0, target: EventTarget = window) =>
  act(() => void target.dispatchEvent(Object.assign(new MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, button: 0 }), { pointerId: 1, pointerType, isPrimary: true })));
const press = (x: number, pointerType: "mouse" | "touch") => fire("pointerdown", x, pointerType, 0, document.elementFromPoint(x, 0)!);

describe("useDayDrag", () => {
  it("mouse: starts after a few pixels and drops on the day under the pointer", () => {
    press(50, "mouse");
    fire("pointermove", 53, "mouse");
    expect(state()).toBe("");
    fire("pointermove", 150, "mouse");
    expect(state()).toBe("2026-12-07>2026-12-08");
    fire("pointerup", 250, "mouse");
    expect(onDrop).toHaveBeenCalledWith("2026-12-07", "2026-12-09");
    expect(state()).toBe("");
  });

  it("a click, a drop on the same day and a drop outside the days move nothing", () => {
    press(50, "mouse");
    fire("pointerup", 50, "mouse");
    press(50, "mouse");
    fire("pointermove", 80, "mouse");
    fire("pointerup", 80, "mouse");
    press(50, "mouse");
    fire("pointermove", 900, "mouse");
    fire("pointerup", 900, "mouse");
    expect(onDrop).not.toHaveBeenCalled();
  });

  it("touch: a swipe scrolls the page, only a held finger lifts the session", () => {
    const scrolls = () => {
      const e = new Event("touchmove", { bubbles: true, cancelable: true });
      window.dispatchEvent(e);
      return !e.defaultPrevented;
    };
    press(50, "touch");
    fire("pointermove", 50, "touch", 40);
    act(() => void vi.advanceTimersByTime(500));
    fire("pointerup", 150, "touch");
    expect(onDrop).not.toHaveBeenCalled();

    press(50, "touch");
    expect(scrolls()).toBe(true);
    act(() => void vi.advanceTimersByTime(400));
    expect(scrolls()).toBe(false);
    fire("pointermove", 150, "touch");
    fire("pointerup", 150, "touch");
    expect(onDrop).toHaveBeenCalledExactlyOnceWith("2026-12-07", "2026-12-08");
    expect(scrolls()).toBe(true);
  });

  it("Escape and a cancelled pointer end the drag without a move; other days cannot be dragged", () => {
    press(50, "mouse");
    fire("pointermove", 150, "mouse");
    act(() => void window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" })));
    fire("pointerup", 150, "mouse");
    press(50, "mouse");
    fire("pointermove", 150, "mouse");
    fire("pointercancel", 150, "mouse");
    fire("pointerup", 150, "mouse");
    press(150, "mouse");
    fire("pointermove", 250, "mouse");
    fire("pointerup", 250, "mouse");
    expect(onDrop).not.toHaveBeenCalled();
  });
});
