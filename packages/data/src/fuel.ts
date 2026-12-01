// Własna lista produktów do fuelingu (żele, izotoniki, gumy) w trybie lokalnym — kolekcja `fuel_products`.
// Produkty domyślne bez marek są w @wydolni/core (DEFAULT_FUEL_PRODUCTS) i nie są tu zapisywane.
// W Supabase nie ma jeszcze tabeli — przy przejściu potrzebna migracja z RLS (tylko właściciel).

import { DEFAULT_FUEL_PRODUCTS, type FuelKind, type FuelProduct } from "@wydolni/core/fueling";
import { type BaseRow, type CollectionOptions, localCollection } from "./collection";
import { LOCAL_USER_ID } from "./index";
import type { KeyValueStore } from "./store";

export interface FuelProductRow extends BaseRow {
  user_id: string;
  name: string;
  kind: FuelKind;
  carbs_g: number;
  sodium_mg: number;
  caffeine_mg: number;
  volume_ml: number | null;
}

export interface FuelProductInput {
  name: string;
  kind: FuelKind;
  carbsG: number;
  sodiumMg?: number;
  caffeineMg?: number;
  volumeMl?: number | null;
}

export const FUEL_KINDS: readonly FuelKind[] = ["gel", "drink", "chew", "bar"];

/** Granice wartości jednej porcji (formularz i dane z magazynu). */
export const FUEL_LIMITS = { carbsG: 150, sodiumMg: 2000, caffeineMg: 300, volumeMl: 1000, nameLength: 60 } as const;

/** Czy wpis produktu mieści się w granicach (formularz). */
export function isValidFuelInput(input: FuelProductInput): boolean {
  const name = input.name.trim();
  const inRange = (v: number | null | undefined, max: number, min = 0) => v === undefined || v === null || (Number.isFinite(v) && v >= min && v <= max);
  return (
    name.length > 0 &&
    name.length <= FUEL_LIMITS.nameLength &&
    FUEL_KINDS.includes(input.kind) &&
    Number.isFinite(input.carbsG) &&
    input.carbsG > 0 &&
    input.carbsG <= FUEL_LIMITS.carbsG &&
    inRange(input.sodiumMg, FUEL_LIMITS.sodiumMg) &&
    inRange(input.caffeineMg, FUEL_LIMITS.caffeineMg) &&
    inRange(input.volumeMl, FUEL_LIMITS.volumeMl, 1)
  );
}

export function toFuelProduct(row: FuelProductRow): FuelProduct {
  return {
    id: row.id,
    name: row.name,
    kind: row.kind,
    carbsG: row.carbs_g,
    sodiumMg: row.sodium_mg,
    caffeineMg: row.caffeine_mg,
    ...(row.volume_ml ? { volumeMl: row.volume_ml } : {}),
  };
}

export function createFuelRepo(store: KeyValueStore, options: CollectionOptions = {}) {
  const products = localCollection<FuelProductRow>(store, "fuel_products", options);
  const fields = (input: FuelProductInput) => ({
    name: input.name.trim().slice(0, FUEL_LIMITS.nameLength),
    kind: input.kind,
    carbs_g: input.carbsG,
    sodium_mg: input.sodiumMg ?? 0,
    caffeine_mg: input.caffeineMg ?? 0,
    volume_ml: input.volumeMl ?? null,
  });
  return {
    products,
    list: () => products.list((p) => p.user_id === LOCAL_USER_ID),
    /** Produkty domyślne + własne (własne po domyślnych). */
    async all(): Promise<FuelProduct[]> {
      const own = await products.list((p) => p.user_id === LOCAL_USER_ID);
      return [...DEFAULT_FUEL_PRODUCTS, ...own.map(toFuelProduct)];
    },
    async add(input: FuelProductInput): Promise<FuelProductRow> {
      if (!isValidFuelInput(input)) throw new Error("Niepoprawne wartości produktu");
      return products.insert({ user_id: LOCAL_USER_ID, ...fields(input) });
    },
    async update(id: string, input: FuelProductInput): Promise<FuelProductRow> {
      if (!isValidFuelInput(input)) throw new Error("Niepoprawne wartości produktu");
      return products.update(id, fields(input));
    },
    remove: (id: string) => products.remove(id),
    exportAll: () => products.exportAll(),
    clear: () => products.clear(),
  };
}

export type FuelRepo = ReturnType<typeof createFuelRepo>;
