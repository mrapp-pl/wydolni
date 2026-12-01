import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createTransient } from "./useTransientState";

describe("createTransient", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("returns to idle after the delay", () => {
    const seen: string[] = [];
    const t = createTransient<string>((v) => seen.push(v), "idle", 4000);
    t.show("copied");
    vi.advanceTimersByTime(3999);
    expect(seen).toEqual(["copied"]);
    vi.advanceTimersByTime(1);
    expect(seen).toEqual(["copied", "idle"]);
  });

  it("two quick shows: the message lasts 4 s from the last one", () => {
    const seen: string[] = [];
    const t = createTransient<string>((v) => seen.push(v), "idle", 4000);
    t.show("copied");
    vi.advanceTimersByTime(3000);
    t.show("copied");
    vi.advanceTimersByTime(3000);
    expect(seen).toEqual(["copied", "copied"]);
    vi.advanceTimersByTime(1000);
    expect(seen).toEqual(["copied", "copied", "idle"]);
  });

  it("cancel (unmount) clears the pending timer", () => {
    const set = vi.fn();
    const t = createTransient<string>(set, "idle", 4000);
    t.show("copied");
    t.cancel();
    vi.advanceTimersByTime(10000);
    expect(set).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(0);
  });
});
