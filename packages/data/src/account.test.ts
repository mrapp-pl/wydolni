import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  APP_KEY_PREFIX,
  countAllData,
  deleteAllData,
  EXPORT_FORMAT,
  EXPORT_FORMAT_VERSION,
  exportAllData,
  exportFileName,
  LOCAL_COLLECTIONS,
  moduleCounts,
  serializeExport,
} from "./account";
import { createActivitiesRepo } from "./activities";
import { localCollection } from "./collection";
import { LOCAL_USER_ID } from "./index";
import { createNutritionRepo } from "./nutrition";
import { hasCollection, LOCAL_PREFIX } from "./optional";
import { createShoesRepo } from "./shoes";
import { memoryStore, type KeyValueStore } from "./store";
import { createWellnessRepo } from "./wellness";

const SRC = new URL(".", import.meta.url);

/** Pliki repozytoriów (bez testów i bez infrastruktury: collection.ts, optional.ts, account.ts). */
function repoFiles(): string[] {
  const infra = new Set(["collection.ts", "optional.ts", "account.ts", "store.ts", "index.ts"]);
  return readdirSync(SRC).filter((f) => f.endsWith(".ts") && !f.endsWith(".test.ts") && !infra.has(f));
}

/** Nazwy kolekcji użyte w repozytoriach: localCollection<…>(store, "x"…) i optionalCollection<…>(store, "x"…). */
function collectionsUsedInRepos(): Map<string, string> {
  const found = new Map<string, string>();
  const call = /\b(?:localCollection|optionalCollection)\s*(?:<[^(]*?>)?\s*\(\s*\w+\s*,\s*(["'`])([^"'`]+)\1/g;
  for (const file of repoFiles()) {
    const source = readFileSync(new URL(file, SRC), "utf8");
    for (const m of source.matchAll(call)) found.set(m[2] as string, file);
  }
  return found;
}

const registered = new Set<string>(LOCAL_COLLECTIONS.map((c) => c.name));

describe("rejestr kolekcji (zapadka)", () => {
  it("obejmuje każdą kolekcję z repozytoriów — nowa kolekcja bez wpisu w LOCAL_COLLECTIONS = czerwony test", () => {
    const used = collectionsUsedInRepos();
    expect(used.size).toBeGreaterThanOrEqual(10); // regex nadal łapie wywołania
    const missing = [...used].filter(([name]) => !registered.has(name)).map(([name, file]) => `${name} (${file})`);
    expect(missing).toEqual([]);
  });

  it("nie ma wpisów martwych ani zdublowanych", () => {
    const used = collectionsUsedInRepos();
    expect(LOCAL_COLLECTIONS.filter((c) => !used.has(c.name)).map((c) => c.name)).toEqual([]);
    expect(registered.size).toBe(LOCAL_COLLECTIONS.length);
  });

  it("każde wywołanie kolekcji w repozytoriach ma nazwę-literał (inaczej zapadka by jej nie zobaczyła)", () => {
    const anyCall = /(?:localCollection|optionalCollection)\s*(?:<[^(]*?>)?\s*\(/g;
    const literalCall = /(?:localCollection|optionalCollection)\s*(?:<[^(]*?>)?\s*\(\s*\w+\s*,\s*["'`]/g;
    const offenders: string[] = [];
    for (const file of repoFiles()) {
      const source = readFileSync(new URL(file, SRC), "utf8");
      if ((source.match(anyCall) ?? []).length !== (source.match(literalCall) ?? []).length) offenders.push(file);
    }
    expect(offenders).toEqual([]);
  });
});

async function seed(store: KeyValueStore) {
  await createShoesRepo(store).add({ brand: "Nike", model: "Pegasus 41" });
  await createWellnessRepo(store).saveDay("2026-11-01", { resting_hr: 48 });
  await createNutritionRepo(store).settings.insert({
    user_id: LOCAL_USER_ID,
    body_weight_kg: 70,
  } as never);
  await localCollection(store, "activities").insert({ user_id: LOCAL_USER_ID, distance_m: 10_000 } as never);
  await store.setItem(`${APP_KEY_PREFIX}theme`, "dark");
  await store.setItem("inna-aplikacja:token", "nie-ruszać");
}

describe("exportAllData", () => {
  it("wersja formatu, data w Europe/Warsaw i zawartość każdej kolekcji", async () => {
    const store = memoryStore();
    await seed(store);
    // 23:30 UTC 1 listopada = 00:30 2 listopada w Warszawie
    const data = await exportAllData(store, { now: () => new Date("2026-11-01T23:30:00Z") });
    expect(data).toMatchObject({
      format: EXPORT_FORMAT,
      version: EXPORT_FORMAT_VERSION,
      exported_on: "2026-11-02",
      exported_at: "2026-11-01T23:30:00.000Z",
      time_zone: "Europe/Warsaw",
      mode: "local",
      user_id: LOCAL_USER_ID,
    });
    expect(Object.keys(data.collections).sort()).toEqual([...registered].sort());
    expect(data.collections.shoes).toHaveLength(1);
    expect(data.collections.shoes[0]).toMatchObject({ brand: "Nike", model: "Pegasus 41" });
    expect(data.collections.wellness_days).toHaveLength(1);
    expect(data.collections.nutrition_settings).toHaveLength(1);
    expect(data.collections.activities).toHaveLength(1);
    expect(data.collections.races).toEqual([]);
    expect(data.other).toEqual({ "wydolni:theme": "dark" });
    expect(exportFileName(data)).toBe("wydolni-dane-2026-11-02.json");
    expect(exportFileName({ ...data, mode: "account" })).toBe("wydolni-konto-2026-11-02.json");
  });

  it("plik JSON da się wczytać z powrotem bez strat", async () => {
    const store = memoryStore();
    await seed(store);
    const data = await exportAllData(store);
    expect(JSON.parse(serializeExport(data))).toEqual(data);
  });

  it("magazyn bez listy kluczy: kolekcje są, `other` puste", async () => {
    const base = memoryStore();
    await seed(base);
    const { getItem, setItem, removeItem } = base;
    const data = await exportAllData({ getItem, setItem, removeItem });
    expect(data.collections.shoes).toHaveLength(1);
    expect(data.other).toEqual({});
  });
});

describe("deleteAllData", () => {
  it("czyści wszystkie kolekcje i klucze wydolni:, zostawia cudze klucze", async () => {
    const store = memoryStore();
    await seed(store);
    const removed = await deleteAllData(store);
    expect(removed).toBe(5); // shoes, wellness_days, nutrition_settings, activities, theme
    for (const { name } of LOCAL_COLLECTIONS) expect(await hasCollection(store, name)).toBe(false);
    expect(await store.getItem("wydolni:theme")).toBeNull();
    expect(await store.getItem("inna-aplikacja:token")).toBe("nie-ruszać");
    expect(await store.getAllKeys?.()).toEqual(["inna-aplikacja:token"]);
    const counts = await countAllData(store);
    expect(Object.values(counts).every((n) => n === 0)).toBe(true);
    // repozytoria po usunięciu działają od zera
    expect(await createShoesRepo(store).list()).toEqual([]);
    expect(await createActivitiesRepo(store).list()).toEqual([]);
  });

  it("usuwa też nieznane kolekcje z prefiksem (np. ze starszej wersji aplikacji)", async () => {
    const store = memoryStore({ [`${LOCAL_PREFIX}stara_kolekcja`]: "[]", "wydolni:v0:shoes": "[]" });
    expect(await deleteAllData(store)).toBe(2);
    expect(await store.getAllKeys?.()).toEqual([]);
  });

  it("pusty magazyn: nic do usunięcia", async () => {
    expect(await deleteAllData(memoryStore())).toBe(0);
  });
});

describe("countAllData", () => {
  it("liczy rekordy w kolekcjach", async () => {
    const store = memoryStore();
    await seed(store);
    const counts = await countAllData(store);
    expect(counts.shoes).toBe(1);
    expect(counts.meals).toBe(0);
  });
});

describe("moduleCounts", () => {
  const none = Object.fromEntries(LOCAL_COLLECTIONS.map((c) => [c.name, 0])) as Parameters<typeof moduleCounts>[0];
  it("a workout with its samples is one entry, not two", () => {
    expect(moduleCounts({ ...none, activities: 72, activity_streams: 48 })).toEqual([{ module: "journal", count: 72 }]);
  });
  it("strength data is on the list, sets do not count one by one", () => {
    expect(moduleCounts({ ...none, strength_programs: 1, strength_sessions: 12, strength_prescriptions: 60, strength_set_logs: 180 })).toEqual([
      { module: "strength", count: 13 },
    ]);
  });
});
