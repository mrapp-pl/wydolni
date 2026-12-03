// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// The store is a thin localStorage-backed external store; React hooks are stubbed so it can run in node.
vi.mock("react", () => ({
  useCallback: <T>(fn: T) => fn,
  useSyncExternalStore: (subscribe: (l: () => void) => () => void, get: () => unknown) => {
    subscribe(() => {});
    return get();
  },
}));

type Storage = { getItem: (k: string) => string | null; setItem: (k: string, v: string) => void };

function stubWindow(storage: Storage) {
  vi.stubGlobal("window", {
    localStorage: storage,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  });
}

function memoryStorage(): Storage & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
  };
}

async function load() {
  vi.resetModules();
  return (await import("./race-shortlist-store")).useMyRaces;
}

beforeEach(() => {
  vi.resetModules();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("useMyRaces", () => {
  it("starts empty when nothing is stored", async () => {
    stubWindow(memoryStorage());
    const useMyRaces = await load();
    expect(useMyRaces().ids).toEqual([]);
  });

  it("toggle adds an id, persists it to localStorage and removes it on the second call", async () => {
    const storage = memoryStorage();
    stubWindow(storage);
    const useMyRaces = await load();
    useMyRaces().toggle("wroclaw-polmaraton");
    expect(useMyRaces().ids).toEqual(["wroclaw-polmaraton"]);
    expect(storage.data.get("wydolni:myRaces")).toContain("wroclaw-polmaraton");
    useMyRaces().toggle("wroclaw-polmaraton");
    expect(useMyRaces().ids).toEqual([]);
  });

  it("falls back to in-memory list when localStorage writes throw", async () => {
    stubWindow({
      getItem: () => null,
      setItem: () => {
        throw new Error("blocked");
      },
    });
    const useMyRaces = await load();
    useMyRaces().toggle("a");
    expect(useMyRaces().ids).toEqual(["a"]);
  });

  it("ignores corrupt stored data instead of throwing", async () => {
    const storage = memoryStorage();
    storage.data.set("wydolni:myRaces", "{not json");
    stubWindow(storage);
    const useMyRaces = await load();
    expect(useMyRaces().ids).toEqual([]);
  });
});
