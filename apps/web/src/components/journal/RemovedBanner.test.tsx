// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";
import type { ActivityRow } from "@wydolni/data/activities";
import { RemovedBanner } from "./RemovedBanner";
import { rememberRemoved } from "./removed-activity";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const a = { id: "a" } as unknown as ActivityRow;

async function mount(restore = vi.fn(async () => ({ activity: a, stream: null }))) {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const onRestored = vi.fn();
  await act(async () => {
    createRoot(host).render(<RemovedBanner repo={{ restore }} onRestored={onRestored} />);
  });
  return { host, restore, onRestored };
}

describe("RemovedBanner", () => {
  it("shows nothing when no workout was just removed", async () => {
    const { host } = await mount();
    expect(host.querySelector("button")).toBeNull();
    expect(host.querySelector('[role="status"]')).not.toBeNull();
  });

  it("undo restores the workout and its stream", async () => {
    rememberRemoved(a, null);
    const { host, restore, onRestored } = await mount();
    expect(host.textContent).toContain("Usunięto trening.");
    await act(async () => (host.querySelector("button") as HTMLButtonElement).click());
    expect(restore).toHaveBeenCalledWith(a, null);
    expect(onRestored).toHaveBeenCalled();
    expect(host.textContent).toContain("Przywrócono trening.");
  });

  it("a failed undo keeps the offer, also after the window, so the workout is not lost", async () => {
    vi.useFakeTimers();
    rememberRemoved(a, null);
    const restore = vi.fn(async () => ({ activity: a, stream: null }));
    restore.mockRejectedValueOnce(new Error("offline"));
    const { host, onRestored } = await mount(restore);
    await act(async () => (host.querySelector("button") as HTMLButtonElement).click());
    expect(host.textContent).toContain("Nie udało się przywrócić treningu.");
    await act(async () => {
      vi.advanceTimersByTime(60_000);
    });
    vi.useRealTimers();
    await act(async () => (host.querySelector("button") as HTMLButtonElement).click());
    expect(restore).toHaveBeenCalledTimes(2);
    expect(onRestored).toHaveBeenCalledTimes(1);
    expect(host.textContent).toContain("Przywrócono trening.");
  });

  it("without undo nothing is restored and the offer disappears after the window", async () => {
    vi.useFakeTimers();
    rememberRemoved(a, null);
    const { host, restore } = await mount();
    await act(async () => {
      vi.advanceTimersByTime(5100);
    });
    vi.useRealTimers();
    expect(host.querySelector("button")).toBeNull();
    expect(restore).not.toHaveBeenCalled();
  });
});
