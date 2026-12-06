// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useToday } from "./ui";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let renders: (string | null)[] = [];
function Probe() {
  const today = useToday();
  renders.push(today);
  return <span>{today}</span>;
}

describe("useToday (#1390)", () => {
  let root: Root;
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-06T22:30:00Z")); // 23:30 in Warsaw
    renders = [];
    const el = document.createElement("div");
    document.body.append(el);
    root = createRoot(el);
    act(() => root.render(<Probe />));
  });
  afterEach(() => {
    act(() => root.unmount());
    document.body.innerHTML = "";
    vi.useRealTimers();
  });

  it("moves to the next day after midnight in an open tab", () => {
    expect(renders.at(-1)).toBe("2026-12-06");
    act(() => {
      vi.setSystemTime(new Date("2026-12-06T23:30:00Z")); // 00:30 next day
      vi.advanceTimersByTime(60_000);
    });
    expect(renders.at(-1)).toBe("2026-12-07");
  });

  it("picks up the new day when the tab becomes visible", () => {
    act(() => {
      vi.setSystemTime(new Date("2026-12-07T08:00:00Z"));
      document.dispatchEvent(new Event("visibilitychange"));
    });
    expect(renders.at(-1)).toBe("2026-12-07");
  });

  it("does not re-render while the date is unchanged", () => {
    const before = renders.length;
    act(() => {
      vi.advanceTimersByTime(5 * 60_000);
      window.dispatchEvent(new Event("focus"));
    });
    expect(renders.length).toBe(before);
  });
});
