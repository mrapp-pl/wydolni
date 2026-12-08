// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ActivitiesRepo, ActivityRow } from "@wydolni/data/activities";
import { PENDING_DELETE_MS } from "@wydolni/core/pending-delete";
import { clearRemovedActivity, rememberRemovedActivity } from "@/lib/removed-activity";
import { RemovedActivityNotice } from "./RemovedActivityNotice";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const activity = { id: "a1", title: "Bieg" } as unknown as ActivityRow;

function mount(restore: ActivitiesRepo["restore"], onRestored = vi.fn()) {
  const host = document.createElement("div");
  document.body.append(host);
  act(() => createRoot(host).render(<RemovedActivityNotice repo={{ restore } as unknown as ActivitiesRepo} onRestored={onRestored} />));
  return { host, onRestored };
}

describe("RemovedActivityNotice", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    clearRemovedActivity();
    vi.useRealTimers();
    document.body.innerHTML = "";
  });

  it("renders nothing until something was removed", () => {
    const { host } = mount(vi.fn());
    expect(host.textContent).toBe("");
  });

  it("shows a live-region notice and restores on Undo", async () => {
    const restore = vi.fn().mockResolvedValue({ activity, stream: null });
    const { host, onRestored } = mount(restore);
    act(() => rememberRemovedActivity({ activity, stream: null }));
    expect(host.querySelector('[role="status"]')?.textContent).toContain("Usunięto trening.");
    await act(async () => host.querySelector("button")!.click());
    expect(restore).toHaveBeenCalledWith(activity, null);
    expect(onRestored).toHaveBeenCalledOnce();
    expect(host.textContent).toBe("");
  });

  it("disappears after the undo window without restoring", () => {
    const restore = vi.fn();
    const { host } = mount(restore);
    act(() => rememberRemovedActivity({ activity, stream: null }));
    act(() => void vi.advanceTimersByTime(PENDING_DELETE_MS + 1));
    expect(host.textContent).toBe("");
    expect(restore).not.toHaveBeenCalled();
  });

  it("tells the user when the restore fails", async () => {
    const { host } = mount(vi.fn().mockRejectedValue(new Error("x")));
    act(() => rememberRemovedActivity({ activity, stream: null }));
    await act(async () => host.querySelector("button")!.click());
    expect(host.querySelector('[role="alert"]')?.textContent).toContain("Nie udało się przywrócić");
  });
});
