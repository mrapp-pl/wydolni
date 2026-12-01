import { describe, expect, it } from "vitest";
import { localCollection, type BaseRow } from "./collection";
import { LOCAL_PREFIX, hasCollection, optionalCollection } from "./optional";
import { memoryStore } from "./store";

interface Note extends BaseRow {
  user_id: string;
  text: string;
}

describe("optionalCollection", () => {
  it("brak kolekcji w magazynie: hasCollection=false, optionalCollection=null", async () => {
    const store = memoryStore();
    expect(await hasCollection(store, "notes")).toBe(false);
    expect(await optionalCollection<Note>(store, "notes")).toBeNull();
  });

  it("po pierwszym zapisie kolekcja istnieje i jest czytelna", async () => {
    const store = memoryStore();
    await localCollection<Note>(store, "notes").insert({ user_id: "u1", text: "a" });
    expect(await hasCollection(store, "notes")).toBe(true);
    const notes = await optionalCollection<Note>(store, "notes");
    expect(notes).not.toBeNull();
    expect((await notes!.list()).map((n) => n.text)).toEqual(["a"]);
  });

  it("klucz używa prefiksu domyślnego albo własnego", async () => {
    const store = memoryStore({ [`${LOCAL_PREFIX}notes`]: "[]", "x:other": "[]" });
    expect(await hasCollection(store, "notes")).toBe(true);
    expect(await hasCollection(store, "other")).toBe(false);
    expect(await hasCollection(store, "other", "x:")).toBe(true);
    expect(await optionalCollection<Note>(store, "other", { prefix: "x:" })).not.toBeNull();
  });
});
