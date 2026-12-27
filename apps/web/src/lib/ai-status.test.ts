import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// ai-status.ts trzyma stan na poziomie modułu, więc każdy test ładuje świeżą kopię.
// useSyncExternalStore podmieniamy na wersję, która zapamiętuje subscribe/snapshot — dzięki temu
// sprawdzamy zachowanie bez renderowania Reacta.
const hook = vi.hoisted(() => ({
  subscribe: null as null | ((listener: () => void) => () => void),
  snapshot: null as null | (() => unknown),
}));
vi.mock("react", () => ({
  useSyncExternalStore: (subscribe: (l: () => void) => () => void, snapshot: () => unknown) => {
    hook.subscribe = subscribe;
    hook.snapshot = snapshot;
    return snapshot();
  },
}));

const HINT_KEY = "wydolni:aiVisible";

function fakeStorage(initial: Record<string, string> = {}, throws = false) {
  const data = new Map(Object.entries(initial));
  const guard = () => {
    if (throws) throw new Error("blocked");
  };
  return {
    data,
    getItem: (k: string) => (guard(), data.get(k) ?? null),
    setItem: (k: string, v: string) => (guard(), void data.set(k, v)),
    removeItem: (k: string) => (guard(), void data.delete(k)),
  };
}

const visibleStatus = { visible: true, enabled: true, missing: null, model: "claude-sonnet-5-5", budget: null };
const hiddenStatus = { visible: false, enabled: false, missing: null, model: null, budget: null };

const jsonResponse = (body: unknown, ok = true) => ({ ok, json: async () => body });
const flush = () => new Promise((resolve) => setTimeout(resolve, 0));
/** The answer "visible" also loads the protocol module, so wait for the result, not for a fixed number of turns. */
const confirmed = () => vi.waitFor(() => expect((hook.snapshot?.() as { confirmed: boolean }).confirmed).toBe(true));

async function load(options: { storage?: ReturnType<typeof fakeStorage>; fetchImpl?: ReturnType<typeof vi.fn> } = {}) {
  const storage = options.storage ?? fakeStorage();
  const fetchImpl = options.fetchImpl ?? vi.fn().mockResolvedValue(jsonResponse(hiddenStatus));
  vi.stubGlobal("window", { localStorage: storage });
  vi.stubGlobal("fetch", fetchImpl);
  vi.resetModules();
  const mod = await import("./ai-status");
  return { mod, storage, fetchImpl };
}

beforeEach(() => {
  hook.subscribe = null;
  hook.snapshot = null;
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe("useAiStatus", () => {
  it("po stronie serwera i przed subskrypcją stan jest ukryty i niepotwierdzony", async () => {
    const { mod } = await load();
    const state = mod.useAiStatus();
    expect(state.confirmed).toBe(false);
    expect(state.status.visible).toBe(false);
  });

  it("podpowiedź z urządzenia pokazuje pozycję w menu, zanim odpowie serwer", async () => {
    const fetchImpl = vi.fn().mockReturnValue(new Promise(() => {}));
    const { mod } = await load({ storage: fakeStorage({ [HINT_KEY]: "1" }), fetchImpl });
    mod.useAiStatus();
    hook.subscribe?.(() => {});
    const state = hook.snapshot?.() as { status: { visible: boolean }; confirmed: boolean };
    expect(state.status.visible).toBe(true);
    expect(state.confirmed).toBe(false);
    expect(fetchImpl).toHaveBeenCalledWith("/api/ai/status", { cache: "no-store", credentials: "same-origin" });
  });

  it("zepsuty localStorage nie wywraca odczytu podpowiedzi", async () => {
    const fetchImpl = vi.fn().mockReturnValue(new Promise(() => {}));
    const { mod } = await load({ storage: fakeStorage({}, true), fetchImpl });
    mod.useAiStatus();
    hook.subscribe?.(() => {});
    expect((hook.snapshot?.() as { status: { visible: boolean } }).status.visible).toBe(false);
  });
});

describe("odpowiedź serwera", () => {
  it("potwierdza stan, zapisuje podpowiedź i powiadamia subskrybentów", async () => {
    const fetchImpl = vi.fn().mockResolvedValue(jsonResponse(visibleStatus));
    const { mod, storage } = await load({ fetchImpl });
    const listener = vi.fn();
    mod.useAiStatus();
    hook.subscribe?.(listener);
    await confirmed();
    const state = hook.snapshot?.() as { status: typeof visibleStatus; confirmed: boolean };
    expect(state.confirmed).toBe(true);
    expect(state.status.model).toBe("claude-sonnet-5-5");
    expect(storage.data.get(HINT_KEY)).toBe("1");
    expect(listener).toHaveBeenCalled();
  });

  it("odpowiedź „ukryte” usuwa podpowiedź", async () => {
    const fetchImpl = vi.fn().mockResolvedValue(jsonResponse(hiddenStatus));
    const { mod, storage } = await load({ storage: fakeStorage({ [HINT_KEY]: "1" }), fetchImpl });
    mod.useAiStatus();
    hook.subscribe?.(() => {});
    await flush();
    expect(storage.data.has(HINT_KEY)).toBe(false);
    expect((hook.snapshot?.() as { confirmed: boolean }).confirmed).toBe(true);
  });

  it("błąd serwera kończy oczekiwanie, ale nie odkrywa asystenta", async () => {
    const fetchImpl = vi.fn().mockResolvedValue(jsonResponse({}, false));
    const { mod } = await load({ fetchImpl });
    mod.useAiStatus();
    hook.subscribe?.(() => {});
    await flush();
    const state = hook.snapshot?.() as { status: { visible: boolean }; confirmed: boolean };
    expect(state.confirmed).toBe(true);
    expect(state.status.visible).toBe(false);
  });

  it("odpowiedź niezgodna ze schematem jest traktowana jak błąd", async () => {
    const fetchImpl = vi.fn().mockResolvedValue(jsonResponse({ visible: "tak" }));
    const { mod } = await load({ fetchImpl });
    mod.useAiStatus();
    hook.subscribe?.(() => {});
    await flush();
    expect((hook.snapshot?.() as { status: { visible: boolean } }).status.visible).toBe(false);
  });

  it("brak sieci zostawia ostatni znany stan", async () => {
    const fetchImpl = vi.fn().mockResolvedValueOnce(jsonResponse(visibleStatus)).mockRejectedValueOnce(new Error("offline"));
    const { mod } = await load({ fetchImpl });
    mod.useAiStatus();
    hook.subscribe?.(() => {});
    await confirmed();
    mod.refreshAiStatus();
    await flush();
    expect((hook.snapshot?.() as { status: { visible: boolean } }).status.visible).toBe(true);
  });

  it("nie wysyła drugiego żądania, gdy pierwsze jeszcze trwa", async () => {
    const fetchImpl = vi.fn().mockReturnValue(new Promise(() => {}));
    const { mod } = await load({ fetchImpl });
    mod.refreshAiStatus();
    mod.refreshAiStatus();
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });
});

describe("setAiBudget", () => {
  const budget = { spentPln: 1, capPln: 10, remainingPln: 9, ok: true };

  it("dopisuje budżet tylko do potwierdzonego, włączonego stanu", async () => {
    const fetchImpl = vi.fn().mockResolvedValue(jsonResponse(visibleStatus));
    const { mod } = await load({ fetchImpl });
    mod.useAiStatus();
    hook.subscribe?.(() => {});
    await confirmed();
    mod.setAiBudget(budget as never);
    expect((hook.snapshot?.() as { status: { budget: unknown } }).status.budget).toEqual(budget);
  });

  it("ignoruje budżet, gdy stan jest niepotwierdzony", async () => {
    const fetchImpl = vi.fn().mockReturnValue(new Promise(() => {}));
    const { mod } = await load({ fetchImpl });
    mod.useAiStatus();
    hook.subscribe?.(() => {});
    mod.setAiBudget(budget as never);
    expect((hook.snapshot?.() as { status: { budget: unknown } }).status.budget).toBeNull();
  });
});
