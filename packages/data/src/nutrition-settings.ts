// The nutrition settings and one value of them that has no column on the account: the water target (ml per kg of body
// mass). PostgREST refuses a whole row with an unknown column, so on an account the value stays on this device, under
// the id of the account. Without an account the row on the device holds everything, as before.

import { localCollection, type Collection, type CollectionOptions } from "./collection";
import type { NutritionSettings } from "./nutrition";
import type { CollectionBackend } from "./remote";
import type { KeyValueStore } from "./store";

const NAME = "nutrition_settings";
const waterKey = (userId: string) => `wydolni:water-ml-per-kg:${userId}`;

/** The value kept on this device for the account; undefined = never set here. */
async function readWater(store: KeyValueStore, userId: string): Promise<number | null | undefined> {
  const raw = await store.getItem(waterKey(userId));
  if (raw === null) return undefined;
  const value = Number(raw);
  return raw !== "" && Number.isFinite(value) ? value : null;
}

const writeWater = (store: KeyValueStore, userId: string, value: number | null) => store.setItem(waterKey(userId), value === null ? "" : String(value));

/** `nutrition_settings` with the water target from the right place. Use it instead of `localCollection` when the target matters. */
export function nutritionSettingsCollection(store: KeyValueStore, options: CollectionOptions = {}): Collection<NutritionSettings> {
  const rows = localCollection<NutritionSettings>(store, NAME, options);
  /** The signed-in account, or null when the rows are on this device. */
  const account = async (): Promise<string | null> => {
    const backend = store.remote ? await store.remote.current() : null;
    return backend?.handles(NAME) ? backend.userId : null;
  };
  async function withWater<R extends NutritionSettings | null>(row: R): Promise<R> {
    const userId = row ? await account() : null;
    if (!row || userId === null) return row;
    const water = await readWater(store, userId);
    return water === undefined ? row : { ...row, water_ml_per_kg: water };
  }
  const allWithWater = (found: NutritionSettings[]) => Promise.all(found.map((row) => withWater(row)));
  /** Saves the row first: when the account refuses it, the device value does not change either. */
  async function save(values: Partial<NutritionSettings>, write: () => Promise<NutritionSettings>): Promise<NutritionSettings> {
    const userId = await account();
    const saved = await write();
    if (userId !== null && values.water_ml_per_kg !== undefined) await writeWater(store, userId, values.water_ml_per_kg);
    return withWater(saved);
  }
  return {
    ...rows,
    list: async (where) => allWithWater(await rows.list(where)),
    get: async (id) => withWater(await rows.get(id)),
    exportAll: async () => allWithWater(await rows.exportAll()),
    insert: (row) => save(row, () => rows.insert(row)),
    update: (id, patch, seen) => save(patch, () => rows.update(id, patch, seen)),
    clear: async () => {
      await rows.clear();
      await clearDeviceWater(store);
    },
  };
}

/** Together with deleting the settings: also the value kept on this device for the signed-in account. */
export async function clearDeviceWater(store: KeyValueStore): Promise<void> {
  const backend = store.remote ? await store.remote.current() : null;
  if (backend) await store.removeItem(waterKey(backend.userId));
}

/** When the settings of the device move to the account, their water target stays here; a value set on the account wins. */
export async function keepWaterOnDevice(store: KeyValueStore, backend: Pick<CollectionBackend, "userId">, row: unknown): Promise<void> {
  const value = (row as Partial<NutritionSettings>).water_ml_per_kg;
  if (typeof value === "number" && (await readWater(store, backend.userId)) === undefined) await writeWater(store, backend.userId, value);
}
