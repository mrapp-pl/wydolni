import { describe, expect, it } from "vitest";
import { memoryStore, webStorage } from "./store";

function fakeStorage(): Storage {
  const data = new Map<string, string>();
  return {
    get length() {
      return data.size;
    },
    clear: () => data.clear(),
    getItem: (k) => data.get(k) ?? null,
    key: (i) => [...data.keys()][i] ?? null,
    removeItem: (k) => void data.delete(k),
    setItem: (k, v) => void data.set(k, v),
  };
}

function brokenStorage(): Storage {
  const fail = () => {
    throw new Error("SecurityError");
  };
  return {
    get length(): number {
      return fail() as never;
    },
    clear: fail,
    getItem: fail,
    key: fail,
    removeItem: fail,
    setItem: fail,
  };
}

describe("memoryStore", () => {
  it("zapis, odczyt, usuwanie i lista kluczy", async () => {
    const store = memoryStore({ a: "1" });
    expect(await store.getItem("a")).toBe("1");
    expect(await store.getItem("brak")).toBeNull();
    await store.setItem("b", "2");
    expect(await store.getAllKeys?.()).toEqual(["a", "b"]);
    await store.removeItem("a");
    expect(await store.getItem("a")).toBeNull();
    expect(await store.getAllKeys?.()).toEqual(["b"]);
  });

  it("instancje są niezależne", async () => {
    const one = memoryStore();
    const two = memoryStore();
    await one.setItem("k", "v");
    expect(await two.getItem("k")).toBeNull();
  });
});

describe("webStorage", () => {
  it("przekazuje operacje do Storage", async () => {
    const raw = fakeStorage();
    const store = webStorage(raw);
    await store.setItem("x", "10");
    expect(raw.getItem("x")).toBe("10");
    expect(await store.getItem("x")).toBe("10");
    expect(await store.getAllKeys?.()).toEqual(["x"]);
    await store.removeItem("x");
    expect(raw.getItem("x")).toBeNull();
  });

  it("zablokowany storage: odczyt i usuwanie bez wyjątku, jak brak danych", async () => {
    const store = webStorage(brokenStorage());
    expect(await store.getItem("x")).toBeNull();
    expect(await store.getAllKeys?.()).toEqual([]);
    await expect(store.removeItem("x")).resolves.toBeUndefined();
  });
});
