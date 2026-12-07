/** How long a lookup may hang on a weak connection before the screen shows its error state with a retry. */
export const LOOKUP_TIMEOUT_MS = 10_000;

type FetchLike = (input: string, init?: { signal?: AbortSignal; headers?: Record<string, string> }) => Promise<Response>;

/**
 * `fetch` that gives up after `timeoutMs` (rejects with an AbortError) instead of hanging on a stalled connection.
 * The fetch implementation is injected so the helper stays free of platform imports and is easy to test.
 */
export async function fetchWithTimeout(
  fetchFn: FetchLike,
  url: string,
  init: { headers?: Record<string, string> } = {},
  timeoutMs: number = LOOKUP_TIMEOUT_MS,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetchFn(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

/** How long a data read may hang on a weak connection before the screen shows its error state with a retry. */
export const READ_TIMEOUT_MS = 15_000;

const READ_METHODS = new Set(["GET", "HEAD"]);

/**
 * Wraps a `fetch` so that **reads** (GET/HEAD) give up after `timeoutMs`, while writes pass through untouched:
 * a write that timed out may still have reached the server, and a retry would then save the entry twice.
 * A caller's own `signal` keeps working (either one aborts the request). Types are generic so it fits both the
 * browser `fetch` and the one the Supabase client expects.
 */
export function withReadTimeout<Input, Init extends { method?: string; signal?: AbortSignal | null }>(
  fetchFn: (input: Input, init?: Init) => Promise<Response>,
  timeoutMs: number = READ_TIMEOUT_MS,
): (input: Input, init?: Init) => Promise<Response> {
  return async (input, init) => {
    const method = (init?.method ?? "GET").toUpperCase();
    if (!READ_METHODS.has(method)) return fetchFn(input, init);
    const controller = new AbortController();
    const outer = init?.signal;
    const forward = () => controller.abort();
    if (outer?.aborted) controller.abort();
    else outer?.addEventListener("abort", forward);
    const timer = setTimeout(forward, timeoutMs);
    try {
      return await fetchFn(input, { ...init, signal: controller.signal } as Init);
    } finally {
      clearTimeout(timer);
      outer?.removeEventListener("abort", forward);
    }
  };
}
