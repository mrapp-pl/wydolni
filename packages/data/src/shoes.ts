// Buty w trybie lokalnym (`shoes`). Przebieg liczy @wydolni/core (shoes.ts): przebieg początkowy
// + aktywności z dziennika z przypisanym butem (`activities.shoe_id`), jeśli dziennik już jest w magazynie.

import { defaultShoeId, summarizeShoes, type ShoeHistoryActivity, type ShoeSummary } from "@wydolni/core/shoes";
import { Constants, type Enums, type Tables } from "@wydolni/db";
import { localCollection, type CollectionOptions } from "./collection";
import { LOCAL_USER_ID } from "./index";
import { optionalCollection } from "./optional";
import type { KeyValueStore } from "./store";

export type Shoe = Tables<"shoes">;
export type ShoeRole = Enums<"shoe_role">;

/** Role butów w kolejności enuma bazy. */
export const SHOE_ROLES: readonly ShoeRole[] = Constants.public.Enums.shoe_role;

/** Domyślny limit przebiegu jak w bazie (650 km). */
export const DEFAULT_SHOE_LIMIT_M = 650_000;

export interface ShoeInput {
  brand: string;
  model: string;
  nickname?: string | null;
  role?: ShoeRole;
  initial_distance_m?: number;
  limit_distance_m?: number;
  purchased_on?: string | null;
  notes?: string | null;
}

export type ShoePatch = Partial<
  Pick<Shoe, "brand" | "model" | "nickname" | "role" | "initial_distance_m" | "limit_distance_m" | "purchased_on" | "notes">
>;

const mine = <T extends { user_id: string }>(row: T) => row.user_id === LOCAL_USER_ID;

export function createShoesRepo(store: KeyValueStore, options: CollectionOptions = {}) {
  const shoes = localCollection<Shoe>(store, "shoes", options);

  return {
    shoes,

    /** Buty użytkownika: aktywne przed wycofanymi, w każdej grupie od najstarszego. */
    async list(): Promise<Shoe[]> {
      const rows = await shoes.list(mine);
      return [...rows.filter((s) => s.status === "active"), ...rows.filter((s) => s.status !== "active")];
    },

    add(input: ShoeInput): Promise<Shoe> {
      return shoes.insert({
        user_id: LOCAL_USER_ID,
        brand: input.brand.trim(),
        model: input.model.trim(),
        nickname: input.nickname?.trim() || null,
        role: input.role ?? "daily",
        status: "active",
        initial_distance_m: Math.max(0, input.initial_distance_m ?? 0),
        limit_distance_m: input.limit_distance_m && input.limit_distance_m > 0 ? input.limit_distance_m : DEFAULT_SHOE_LIMIT_M,
        purchased_on: input.purchased_on ?? null,
        retired_on: null,
        notes: input.notes ?? null,
        // Prywatnie domyślnie (art. 25 RODO); publiczny przebieg tylko po jawnym zaznaczeniu.
        is_public: false,
      });
    },

    update(id: string, patch: ShoePatch): Promise<Shoe> {
      return shoes.update(id, patch);
    },

    retire(id: string, day: string): Promise<Shoe> {
      return shoes.update(id, { status: "retired", retired_on: day });
    },

    reactivate(id: string): Promise<Shoe> {
      return shoes.update(id, { status: "active", retired_on: null });
    },

    remove(id: string) {
      return shoes.remove(id);
    },

    /** Aktywności z dziennika albo null, gdy dziennika jeszcze nie ma w magazynie (wtedy przebieg ręczny). */
    async activities(): Promise<Tables<"activities">[] | null> {
      const activities = await optionalCollection<Tables<"activities">>(store, "activities", options);
      return activities ? activities.list(mine) : null;
    },

    exportAll() {
      return shoes.exportAll();
    },

    clear() {
      return shoes.clear();
    },
  };
}

export type ShoesRepo = ReturnType<typeof createShoesRepo>;

/** Nazwa pary do list i pól wyboru: przydomek albo marka + model. */
export const shoeName = (s: Pick<Shoe, "nickname" | "brand" | "model">) => s.nickname || `${s.brand} ${s.model}`;

/**
 * Buty do wyboru przy treningu w dzienniku (aktywne przed wycofanymi) albo null, gdy modułu butów jeszcze nie
 * ma w magazynie — wtedy dziennik ukrywa pole „Buty”.
 */
export async function loadShoesForJournal(store: KeyValueStore, options: CollectionOptions = {}): Promise<Shoe[] | null> {
  if (!(await optionalCollection<Shoe>(store, "shoes", options))) return null;
  return createShoesRepo(store, options).list();
}

/** Pary do pola wyboru: aktywne i — jeśli trening ma już wycofaną parę — także ta jedna. */
export function shoeChoices(shoes: readonly Shoe[], currentId: string | null = null): Shoe[] {
  return shoes.filter((s) => s.status === "active" || s.id === currentId);
}

/** Domyślna para dla treningu: ostatnio użyta aktywna przy tym samym typie treningu (core `defaultShoeId`) albo null. */
export function suggestShoeId(
  shoes: readonly Shoe[],
  history: readonly ShoeHistoryActivity[],
  training: { sport: string; catalog_unit_code?: string | null },
  excludeActivityId?: string,
): string | null {
  const active = shoes.filter((s) => s.status === "active").map((s) => s.id);
  return defaultShoeId([...history], training, active, excludeActivityId);
}

export type ShoeOverview = { list: (Shoe & { summary: ShoeSummary })[]; fromJournal: boolean };

/** Buty z podsumowaniem przebiegu; `null`, gdy odczyt z magazynu się nie udał (ekran pokazuje błąd i ponowienie). */
export async function loadShoeOverview(repo: Pick<ShoesRepo, "list" | "activities">): Promise<ShoeOverview | null> {
  try {
    const [shoes, activities] = await Promise.all([repo.list(), repo.activities()]);
    return { list: summarizeShoes(shoes, activities ?? []), fromJournal: activities !== null };
  } catch {
    return null;
  }
}
