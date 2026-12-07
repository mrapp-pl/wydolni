import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchWithTimeout } from "./fetch-timeout";

afterEach(() => vi.useRealTimers());

describe("fetchWithTimeout", () => {
  it("returns the response when the network answers in time", async () => {
    const res = new Response("{}");
    const fetchFn = vi.fn().mockResolvedValue(res);
    await expect(fetchWithTimeout(fetchFn, "https://x.test/a", { headers: { Accept: "a" } }, 1000)).resolves.toBe(res);
    expect(fetchFn.mock.calls[0]?.[1]?.headers).toEqual({ Accept: "a" });
  });

  it("aborts a stalled request after the timeout", async () => {
    vi.useFakeTimers();
    const fetchFn = (_url: string, init?: { signal?: AbortSignal }) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")));
      });
    const pending = fetchWithTimeout(fetchFn, "https://x.test/a", {}, 5000);
    const assertion = expect(pending).rejects.toMatchObject({ name: "AbortError" });
    await vi.advanceTimersByTimeAsync(5000);
    await assertion;
  });

  it("clears the timer after a response, so nothing aborts later", async () => {
    vi.useFakeTimers();
    await fetchWithTimeout(vi.fn().mockResolvedValue(new Response("")), "https://x.test/a", {}, 5000);
    expect(vi.getTimerCount()).toBe(0);
  });
});
