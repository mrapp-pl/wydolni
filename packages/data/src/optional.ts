// Kolekcje innych modułów (np. `activities` z dziennika, `plan_days` z planu) czytamy tylko wtedy,
// gdy już istnieją w magazynie — moduł, który ich nie ma, działa w trybie ręcznym.

import { localCollection, type BaseRow, type Collection, type CollectionOptions } from "./collection";
import { activeBackend } from "./remote";
import type { KeyValueStore } from "./store";

/** Prefiks kluczy trybu lokalnego (ten sam co domyślny w collection.ts). */
export const LOCAL_PREFIX = "wydolni:v1:";

/** Czy kolekcja została już kiedykolwiek zapisana w magazynie (na koncie tabela istnieje zawsze). */
export async function hasCollection(store: KeyValueStore, name: string, prefix: string = LOCAL_PREFIX): Promise<boolean> {
  if ((await activeBackend(store))?.handles(name)) return true;
  return (await store.getItem(`${prefix}${name}`)) !== null;
}

/** Kolekcja innego modułu albo null, gdy moduł jeszcze jej nie utworzył. */
export async function optionalCollection<T extends BaseRow>(
  store: KeyValueStore,
  name: string,
  options: CollectionOptions = {},
): Promise<Collection<T> | null> {
  return (await hasCollection(store, name, options.prefix ?? LOCAL_PREFIX)) ? localCollection<T>(store, name, options) : null;
}
