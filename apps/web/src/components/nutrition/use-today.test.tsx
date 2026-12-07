// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useToday } from "./ui";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const rendered = vi.fn();
function Probe() {
  rendered();
  return <p>{useToday()}</p>;
}

describe("useToday (#1390)", () => {
  afterEach(() => {
    vi.useRealTimers();
    document.body.innerHTML = "";
    rendered.mockClear();
  });

  it("moves to the new date after midnight without a reload, and does not re-render while the date is unchanged", async () => {
    vi.useFakeTimers({ toFake: ["Date", "setInterval", "clearInterval"] });
    vi.setSystemTime(new Date("2026-12-06T22:50:00Z")); // 23:50 in Warsaw (CET)
    const host = document.createElement("div");
    document.body.append(host);
    await act(async () => createRoot(host).render(<Probe />));
    expect(host.textContent).toBe("2026-12-06");

    const before = rendered.mock.calls.length;
    await act(async () => void vi.advanceTimersByTime(5 * 60_000)); // still before midnight
    expect(rendered.mock.calls.length).toBe(before);

    await act(async () => void vi.advanceTimersByTime(6 * 60_000)); // past midnight
    expect(host.textContent).toBe("2026-12-07");
  });

  it("a tab that becomes visible after midnight shows the new date", async () => {
    vi.useFakeTimers({ toFake: ["Date"] }); // timer frozen: only the visibility event can update
    vi.setSystemTime(new Date("2026-12-06T22:50:00Z"));
    const host = document.createElement("div");
    document.body.append(host);
    await act(async () => createRoot(host).render(<Probe />));
    vi.setSystemTime(new Date("2026-12-06T23:30:00Z"));
    await act(async () => void document.dispatchEvent(new Event("visibilitychange")));
    expect(host.textContent).toBe("2026-12-07");
  });
});
