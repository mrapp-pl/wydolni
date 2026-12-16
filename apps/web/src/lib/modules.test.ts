import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// modules.ts trzyma stan na poziomie modułu, więc każdy test ładuje świeżą kopię.
const get = vi.fn();
const save = vi.fn();
const adoptDeviceChoice = vi.fn();

vi.mock("./data", () => ({ getStore: () => ({}) }));
vi.mock("@wydolni/data/modules", () => ({
  MODULES_KEY: "wydolni:modules",
  createModulesRepo: () => ({ get, save, adoptDeviceChoice }),
}));
// useSyncExternalStore nie działa poza Reactem — testujemy funkcje i subskrypcję przez przechwycony hook.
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

function stubWindow(storage: ReturnType<typeof fakeStorage>) {
  vi.stubGlobal("window", { localStorage: storage, addEventListener: vi.fn(), removeEventListener: vi.fn() });
}

async function load() {
  vi.resetModules();
  return import("./modules");
}

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

beforeEach(() => {
  get.mockReset();
  save.mockReset();
  adoptDeviceChoice.mockReset().mockResolvedValue(false);
  hook.subscribe = null;
  hook.snapshot = null;
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("useModules", () => {
  it("najpierw pokazuje podpowiedź z przeglądarki, potem wybór z konta", async () => {
    stubWindow(fakeStorage({ "wydolni:modulesHint": JSON.stringify(["running"]) }));
    get.mockResolvedValue(["running", "strength"]);
    const { useModules } = await load();
    useModules();
    const listener = vi.fn();
    hook.subscribe?.(listener);

    expect(hook.snapshot?.()).toEqual(["running"]);
    await flush();
    expect(adoptDeviceChoice).toHaveBeenCalledTimes(1);
    expect(hook.snapshot?.()).toEqual(["running", "strength"]);
    expect(listener).toHaveBeenCalled();
  });

  it("bez podpowiedzi czyta dotychczasowy wybór zapisany w urządzeniu", async () => {
    stubWindow(fakeStorage({ "wydolni:modules": JSON.stringify(["strength", "bogus"]) }));
    get.mockReturnValue(new Promise(() => undefined));
    const { useModules } = await load();
    useModules();
    hook.subscribe?.(() => undefined);

    expect(hook.snapshot?.()).toEqual(["strength"]);
  });

  it("brak wyboru (null) czyści podpowiedź, żeby menu wróciło do trybu konta", async () => {
    const storage = fakeStorage({ "wydolni:modulesHint": JSON.stringify(["strength"]) });
    stubWindow(storage);
    get.mockResolvedValue(null);
    const { useModules } = await load();
    useModules();
    hook.subscribe?.(() => undefined);
    await flush();

    expect(hook.snapshot?.()).toBeNull();
    expect(storage.data.has("wydolni:modulesHint")).toBe(false);
  });

  it("nieudane przeniesienie wyboru z urządzenia nie blokuje odczytu", async () => {
    stubWindow(fakeStorage());
    adoptDeviceChoice.mockRejectedValue(new Error("offline"));
    get.mockResolvedValue(["nutrition"]);
    const { useModules } = await load();
    useModules();
    hook.subscribe?.(() => undefined);
    await flush();

    expect(hook.snapshot?.()).toEqual(["nutrition"]);
  });

  it("na serwerze (bez okna) zawsze null", async () => {
    const { refreshModules } = await load();
    expect(() => refreshModules()).not.toThrow();
    expect(get).not.toHaveBeenCalled();
  });
});

describe("saveModules", () => {
  it("od razu przełącza menu, zapisuje przez repo (konto albo urządzenie) i zostawia podpowiedź", async () => {
    const storage = fakeStorage();
    stubWindow(storage);
    save.mockResolvedValue(["running", "strength"]);
    const { saveModules, useModules } = await load();
    useModules();

    await saveModules(["strength", "running"]);

    expect(save).toHaveBeenCalledWith(["running", "strength"]);
    expect(hook.snapshot?.()).toEqual(["running", "strength"]);
    expect(storage.data.get("wydolni:modulesHint")).toBe(JSON.stringify(["running", "strength"]));
  });

  it("gdy zapis się nie uda, zgłasza błąd i wczytuje to, co naprawdę zapisane", async () => {
    stubWindow(fakeStorage());
    save.mockRejectedValue(new Error("offline"));
    get.mockResolvedValue(["running"]);
    const { saveModules, useModules } = await load();
    useModules();

    await expect(saveModules(["running", "strength"])).rejects.toThrow("offline");
    await flush();
    expect(hook.snapshot?.()).toEqual(["running"]);
  });

  it("wolny pierwszy odczyt nie cofa wyboru zapisanego w międzyczasie", async () => {
    stubWindow(fakeStorage());
    let resolveGet: (v: unknown) => void = () => undefined;
    get.mockReturnValueOnce(new Promise((resolve) => (resolveGet = resolve)));
    save.mockResolvedValue(["running", "strength"]);
    const { saveModules, useModules } = await load();
    useModules();
    hook.subscribe?.(() => undefined); // start first load (pending)
    await flush();

    const saving = saveModules(["running", "strength"]);
    expect(hook.snapshot?.()).toEqual(["running", "strength"]); // shown at once
    expect(save).not.toHaveBeenCalled(); // the write waits for the first read (device→account move)
    resolveGet(["running"]); // the old value arrives late — dropped
    await saving;
    await flush();

    expect(save).toHaveBeenCalledWith(["running", "strength"]);
    expect(hook.snapshot?.()).toEqual(["running", "strength"]);
  });

  it("działa, gdy localStorage jest zablokowany (tryb prywatny)", async () => {
    stubWindow(fakeStorage({}, true));
    save.mockResolvedValue(["strength"]);
    const { saveModules } = await load();

    await expect(saveModules(["strength"])).resolves.toBeUndefined();
  });
});
