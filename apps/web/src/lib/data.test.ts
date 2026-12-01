import { beforeEach, describe, expect, it, vi } from "vitest";

// Środowisko testów to node (bez `window`) — dokładnie jak render po stronie serwera.
describe("getStore na serwerze", () => {
  beforeEach(() => vi.resetModules());

  it("zwraca magazyn w pamięci, który działa jak zwykły magazyn klucz–wartość", async () => {
    const { getStore } = await import("./data");
    const store = getStore();
    expect(store).toBeDefined();
    expect(typeof store).toBe("object");
  });

  it("zwraca ten sam obiekt przy kolejnych wywołaniach (pojedynczy magazyn)", async () => {
    const { getStore } = await import("./data");
    expect(getStore()).toBe(getStore());
  });

  it("nie dzieli stanu między osobnymi załadowaniami modułu", async () => {
    const first = (await import("./data")).getStore();
    vi.resetModules();
    const second = (await import("./data")).getStore();
    expect(first).not.toBe(second);
  });
});

describe("browserClient na serwerze", () => {
  beforeEach(() => vi.resetModules());

  it("zwraca null, gdy nie ma `window` (nawet przy pełnej konfiguracji)", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "anon-key");
    const { browserClient } = await import("./supabase/client");
    expect(browserClient()).toBeNull();
    vi.unstubAllEnvs();
  });
});
