import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchWithTimeout, withReadTimeout } from "./fetch-timeout";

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

describe("withReadTimeout", () => {
  type Init = { method?: string; signal?: AbortSignal | null };
  const stalled = (_url: string, init?: Init) =>
    new Promise<Response>((_resolve, reject) => {
      const abort = () => reject(new DOMException("aborted", "AbortError"));
      if (init?.signal?.aborted) abort();
      else init?.signal?.addEventListener("abort", abort);
    });

  it("aborts a stalled read (GET, and GET by default)", async () => {
    vi.useFakeTimers();
    const wrapped = withReadTimeout(stalled, 5000);
    for (const init of [{ method: "GET" }, undefined, { method: "head" }]) {
      const pending = wrapped("https://x.test/a", init);
      const assertion = expect(pending).rejects.toMatchObject({ name: "AbortError" });
      await vi.advanceTimersByTimeAsync(5000);
      await assertion;
    }
  });

  it("never times out a write, so a retry cannot save the entry twice", async () => {
    vi.useFakeTimers();
    const fetchFn = vi.fn().mockResolvedValue(new Response("{}"));
    const wrapped = withReadTimeout(fetchFn, 5000);
    for (const method of ["POST", "PATCH", "DELETE", "PUT"]) {
      await wrapped("https://x.test/a", { method });
    }
    for (const call of fetchFn.mock.calls) expect(call[1]?.signal).toBeUndefined();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("still honours the caller's own signal and cleans up after a response", async () => {
    vi.useFakeTimers();
    const own = new AbortController();
    const wrapped = withReadTimeout(stalled, 5000);
    const pending = wrapped("https://x.test/a", { signal: own.signal });
    const assertion = expect(pending).rejects.toMatchObject({ name: "AbortError" });
    own.abort();
    await assertion;
    expect(vi.getTimerCount()).toBe(0);

    const ok = new Response("{}");
    await expect(withReadTimeout(vi.fn().mockResolvedValue(ok), 5000)("https://x.test/a")).resolves.toBe(ok);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("rejects at once for a signal that is already aborted", async () => {
    const own = new AbortController();
    own.abort();
    await expect(withReadTimeout(stalled, 5000)("https://x.test/a", { signal: own.signal })).rejects.toMatchObject({ name: "AbortError" });
  });
});
