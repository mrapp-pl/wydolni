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
