// @vitest-environment jsdom
import { act, useEffect } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { usePendingDelete } from "./usePendingDelete";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

type Api = ReturnType<typeof usePendingDelete>;
const holder: { api: Api | null } = { api: null };
const api = (): Api => {
  if (!holder.api) throw new Error("not mounted");
  return holder.api;
};
let root: Root;
const commit = vi.fn(async (id: string) => void id);
const committed = vi.fn();

function Probe() {
  const hook = usePendingDelete(commit, committed, 1000);
  useEffect(() => {
    holder.api = hook;
  });
  return <p>{hook.state.pending.join(",")}</p>;
}

async function mount() {
  const host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  await act(async () => root.render(<Probe />));
}

describe("usePendingDelete (web)", () => {
  afterEach(() => {
    vi.useRealTimers();
    document.body.innerHTML = "";
    commit.mockClear();
    committed.mockClear();
  });

  it("deletes for real only after the window, exactly once", async () => {
    vi.useFakeTimers();
    await mount();
    await act(async () => api().schedule("m1"));
    expect(api().state.pending).toEqual(["m1"]);
    expect(commit).not.toHaveBeenCalled();
    await act(async () => void vi.advanceTimersByTime(1000));
    expect(commit).toHaveBeenCalledTimes(1);
    expect(commit).toHaveBeenCalledWith("m1");
    expect(committed).toHaveBeenCalledTimes(1);
    await act(async () => void vi.advanceTimersByTime(5000));
    expect(commit).toHaveBeenCalledTimes(1);
  });

  it("undo restores the row and never sends the delete", async () => {
    vi.useFakeTimers();
    await mount();
    await act(async () => api().schedule("m1"));
    await act(async () => api().undo("m1"));
    expect(api().state.pending).toEqual([]);
    await act(async () => void vi.advanceTimersByTime(5000));
    expect(commit).not.toHaveBeenCalled();
  });

  it("flush (day change) and unmount commit everything waiting", async () => {
    vi.useFakeTimers();
    await mount();
    await act(async () => {
      api().schedule("a");
      api().schedule("b");
    });
    await act(async () => api().flush());
    expect(commit.mock.calls.map((c) => c[0])).toEqual(["a", "b"]);
    await act(async () => api().schedule("c"));
    await act(async () => root.unmount());
    expect(commit).toHaveBeenCalledTimes(3);
    expect(commit).toHaveBeenLastCalledWith("c");
  });

  it("hiding the tab commits waiting deletes", async () => {
    vi.useFakeTimers();
    await mount();
    await act(async () => api().schedule("m1"));
    Object.defineProperty(document, "visibilityState", { value: "hidden", configurable: true });
    await act(async () => void document.dispatchEvent(new Event("visibilitychange")));
    expect(commit).toHaveBeenCalledWith("m1");
    Object.defineProperty(document, "visibilityState", { value: "visible", configurable: true });
  });
});
