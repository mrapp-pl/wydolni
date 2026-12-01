import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// user-type.ts trzyma stan na poziomie modułu, więc każdy test ładuje świeżą kopię.
const get = vi.fn();
const save = vi.fn();

vi.mock("./data", () => ({ getStore: () => ({}) }));
vi.mock("@wydolni/data/profile", () => ({ createProfileRepo: () => ({ get, save }) }));
vi.mock("@wydolni/data/goals", () => ({
  userTypeFrom: (profile: { userType?: string } | null) => profile?.userType ?? "both",
}));
// useSyncExternalStore nie działa poza Reactem — wołamy tylko funkcje niebędące hookami.
vi.mock("react", () => ({ useSyncExternalStore: vi.fn() }));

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

async function load() {
  vi.resetModules();
  return import("./user-type");
}

beforeEach(() => {
  get.mockReset();
  save.mockReset();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("saveUserType", () => {
  it("zapisuje tryb w profilu i zostawia podpowiedź w urządzeniu", async () => {
    const storage = fakeStorage();
    vi.stubGlobal("window", { localStorage: storage });
    save.mockResolvedValue(undefined);
    const { saveUserType } = await load();

    await saveUserType("runner");

    expect(save).toHaveBeenCalledWith({ userType: "runner" });
    expect(storage.data.get("wydolni:userType")).toBe("runner");
  });

  it("nie zmienia podpowiedzi, gdy zapis profilu się nie uda", async () => {
    const storage = fakeStorage({ "wydolni:userType": "both" });
    vi.stubGlobal("window", { localStorage: storage });
    save.mockRejectedValue(new Error("offline"));
    const { saveUserType } = await load();

    await expect(saveUserType("lifestyle")).rejects.toThrow("offline");
    expect(storage.data.get("wydolni:userType")).toBe("both");
  });

  it("działa, gdy localStorage jest zablokowany (tryb prywatny)", async () => {
    vi.stubGlobal("window", { localStorage: fakeStorage({}, true) });
    save.mockResolvedValue(undefined);
    const { saveUserType } = await load();

    await expect(saveUserType("lifestyle")).resolves.toBeUndefined();
  });
});

describe("refreshUserType", () => {
  it("nic nie robi na serwerze (brak window)", async () => {
    const { refreshUserType } = await load();
    refreshUserType();
    expect(get).not.toHaveBeenCalled();
  });

  it("wczytuje tryb z profilu i zapisuje podpowiedź", async () => {
    const storage = fakeStorage();
    vi.stubGlobal("window", { localStorage: storage });
    get.mockResolvedValue({ userType: "lifestyle" });
    const { refreshUserType } = await load();

    refreshUserType();
    await vi.waitFor(() => expect(storage.data.get("wydolni:userType")).toBe("lifestyle"));
  });

  it("nie odpala drugiego wczytania, gdy pierwsze trwa", async () => {
    vi.stubGlobal("window", { localStorage: fakeStorage() });
    get.mockReturnValue(new Promise(() => undefined));
    const { refreshUserType } = await load();

    refreshUserType();
    refreshUserType();
    expect(get).toHaveBeenCalledTimes(1);
  });

  it("po błędzie profilu zwalnia blokadę i pozwala spróbować ponownie", async () => {
    vi.stubGlobal("window", { localStorage: fakeStorage() });
    get.mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce({ userType: "runner" });
    const { refreshUserType } = await load();

    refreshUserType();
    await vi.waitFor(() => {
      refreshUserType();
      expect(get).toHaveBeenCalledTimes(2);
    });
  });
});
