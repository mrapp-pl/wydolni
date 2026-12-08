import { describe, expect, it } from "vitest";
import { DUPLICATE_KEPT_BOTH_KEY, loadKeptBothPairs, rememberKeptBothPair } from "./duplicate-choices";
import { memoryStore } from "./store";

describe("kept-both duplicate pairs", () => {
  it("starts empty and remembers a pair once", async () => {
    const store = memoryStore();
    expect((await loadKeptBothPairs(store)).size).toBe(0);
    await rememberKeptBothPair(store, "a|b");
    await rememberKeptBothPair(store, "a|b");
    await rememberKeptBothPair(store, "c|d");
    expect([...(await loadKeptBothPairs(store))]).toEqual(["a|b", "c|d"]);
    expect(JSON.parse((await store.getItem(DUPLICATE_KEPT_BOTH_KEY)) ?? "[]")).toEqual(["a|b", "c|d"]);
  });

  it("treats damaged storage as empty and recovers on the next write", async () => {
    const store = memoryStore({ [DUPLICATE_KEPT_BOTH_KEY]: "{not json" });
    expect((await loadKeptBothPairs(store)).size).toBe(0);
    await rememberKeptBothPair(store, "a|b");
    expect([...(await loadKeptBothPairs(store))]).toEqual(["a|b"]);
  });

  it("ignores non-string entries", async () => {
    const store = memoryStore({ [DUPLICATE_KEPT_BOTH_KEY]: JSON.stringify(["a|b", 3, null]) });
    expect([...(await loadKeptBothPairs(store))]).toEqual(["a|b"]);
  });

  it("does not throw when the store fails", async () => {
    const broken = {
      getItem: async () => {
        throw new Error("down");
      },
      setItem: async () => {
        throw new Error("down");
      },
    };
    expect((await loadKeptBothPairs(broken)).size).toBe(0);
    await expect(rememberKeptBothPair(broken, "a|b")).resolves.toBeUndefined();
  });
});
