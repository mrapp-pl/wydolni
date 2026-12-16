"use client";

import { useEffect, useState, type Ref } from "react";
import { dishDetails } from "@wydolni/core/polish-dishes";
import { isFrequentFood, rankFoodResults } from "@wydolni/core/food-search-rank";
import { GENERIC_FOODS_SOURCE, type GenericFood } from "@wydolni/core/generic-foods";
import { isBarcode, type OffFood } from "@wydolni/core/off";
import { filterFoods, type Food, type MealType } from "@wydolni/data/nutrition";
import { genericToFoodInput, isDishFood, searchGenericFoods } from "@wydolni/data/nutrition-day";
import { t } from "@wydolni/ui-tokens/i18n";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { ExternalLink } from "@/components/ui/ExternalLink";
import { Field } from "@/components/ui/Field";
import { fmt } from "./format";
import { type DayData, type Repos, foodLabel } from "./model";
import { OffResults, useOffSearch } from "./OffSearch";
import { StarIcon } from "./ui";
import { EmptyState } from "@/components/ui/EmptyState";

type Props = {
  data: DayData;
  repos: Repos;
  /** meal type currently selected in the form — drives the "Eat again" chips */
  mealType: MealType;
  /** Lets the parent return focus to the search field after a save. */
  searchRef?: Ref<HTMLInputElement>;
  onPickFood: (food: Food) => void;
  onPickOff: (food: OffFood) => void;
  onFavoriteChanged: () => void;
};

const MAX_OWN = 20;

/** Produkty podstawowe (USDA): wybór zapisuje produkt jako własny (bez duplikatów), z wagą sztuki. */
function GenericList({ foods, onPick }: { foods: GenericFood[]; onPick: (f: GenericFood) => void }) {
  return (
    <ul className="flex flex-col">
      {foods.map((f) => (
        <li key={f.code} className="border-b border-line last:border-b-0">
          <button
            type="button"
            onClick={() => onPick(f)}
            aria-label={t("nutrition.add.pickFood", { name: f.name })}
            className="flex min-h-10 w-full min-w-0 flex-col items-start rounded-control px-1 py-2 text-left hover:bg-lane pointer-coarse:min-h-11"
          >
            <span className="w-full truncate text-md text-ink">{isDishFood(f) ? `${f.name} · ${t("nutrition.add.dishBadge")}` : f.name}</span>
            <span className="font-numeric text-sm text-muted">{t("nutrition.off.per100", { kcal: fmt(f.kcal, 0) })}</span>
          </button>
          <DishInfo food={f} />
        </li>
      ))}
    </ul>
  );
}

/** Porcja i skład dania (tylko szacunek; gramy można poprawić po wyborze). */
function DishInfo({ food }: { food: GenericFood }) {
  const dish = isDishFood(food) ? dishDetails(food.code) : null;
  if (!dish) return null;
  return (
    <details className="px-1 pb-2 text-sm text-muted">
      <summary className="flex min-h-11 cursor-pointer items-center">{t("nutrition.add.dishServing", { label: dish.servingLabel, kcal: fmt(dish.kcal, 0) })}</summary>
      <p className="mt-1 font-semibold">{t("nutrition.add.dishIngredients")}</p>
      <ul className="list-inside list-disc">
        {dish.ingredients.map((x) => (
          <li key={x.name}>{t("nutrition.add.dishIngredient", { name: x.name, grams: fmt(x.grams, 0) })}</li>
        ))}
      </ul>
    </details>
  );
}

/** Lista własnych produktów: wybór całym wierszem + gwiazdka ulubionych. */
function FoodList({ foods, favorites, onPick, onToggle, frequent }: { foods: Food[]; favorites: Set<string>; onPick: (f: Food) => void; onToggle: (f: Food) => void; frequent?: (f: Food) => boolean }) {
  return (
    <ul className="flex flex-col">
      {foods.map((f) => {
        const fav = favorites.has(f.id);
        return (
          <li key={f.id} className="flex items-center gap-1 border-b border-line last:border-b-0">
            <button
              type="button"
              onClick={() => onPick(f)}
              aria-label={t("nutrition.add.pickFood", { name: foodLabel(f) })}
              className="flex min-h-10 pointer-coarse:min-h-11 min-w-0 flex-1 flex-col items-start rounded-control px-1 py-2 text-left hover:bg-lane"
            >
              <span className="w-full truncate text-md text-ink">{foodLabel(f)}</span>
              <span className="flex flex-wrap items-center gap-2">
                <span className="font-numeric text-sm text-muted">{t("nutrition.off.per100", { kcal: fmt(f.kcal_per_100g, 0) })}</span>
                {frequent?.(f) ? <Badge tone="outline" size="xs">{t("nutrition.add.frequent")}</Badge> : null}
              </span>
            </button>
            <button
              type="button"
              onClick={() => onToggle(f)}
              aria-pressed={fav}
              aria-label={t("nutrition.add.favoriteToggle", { name: f.name })}
              className={["inline-flex min-h-10 pointer-coarse:min-h-11 min-w-11 items-center justify-center rounded-control hover:bg-lane", fav ? "text-ink" : "text-muted"].join(" ")}
            >
              <StarIcon filled={fav} />
            </button>
          </li>
        );
      })}
    </ul>
  );
}

/**
 * Jedna wyszukiwarka: własne produkty filtrowane od razu (lokalnie), Open Food Facts na żądanie (nazwa albo kod
 * kreskowy). Bez zapytania — ulubione i ostatnio jedzone.
 */
export function FoodPicker({ data, repos, mealType, searchRef, onPickFood, onPickOff, onFavoriteChanged }: Props) {
  const [query, setQuery] = useState("");
  const off = useOffSearch();
  const [eatAgain, setEatAgain] = useState<Food[]>([]);
  const [usage, setUsage] = useState<ReadonlyMap<string, number>>(() => new Map());
  const { day } = data;
  useEffect(() => {
    let live = true;
    void repos.nutrition.foodUsage(day).then((u) => {
      if (live) setUsage(u);
    });
    return () => {
      live = false;
    };
  }, [repos, day, data.recent]);
  useEffect(() => {
    let live = true;
    void repos.nutrition.eatAgain(day, mealType).then((foods) => {
      if (live) setEatAgain(foods);
    });
    return () => {
      live = false;
    };
  }, [repos, day, mealType, data.recent]);
  const q = query.trim();
  // Equally good text matches: the foods the user logs often first (rule in @wydolni/core/food-search-rank).
  const own = q ? rankFoodResults(filterFoods(data.foods, q), usage, q).slice(0, MAX_OWN) : [];
  // Produkt podstawowy, który użytkownik już ma jako własny (ta sama nazwa), pokazujemy tylko raz — jako własny.
  const ownNames = new Set(data.foods.map((f) => f.name));
  const generic = q.length >= 2 && !isBarcode(q) ? searchGenericFoods(q, ownNames) : [];
  const favorites = data.foods.filter((f) => data.favorites.has(f.id));
  const barcode = isBarcode(q);

  async function pickGeneric(food: GenericFood) {
    const saved = await repos.nutrition.findOrAddFood(genericToFoodInput(food));
    onPickFood(saved);
    onFavoriteChanged();
  }

  async function toggle(food: Food) {
    await repos.nutrition.toggleFavorite(food.id);
    onFavoriteChanged();
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <div className="flex flex-wrap items-end gap-3">
          <Field
            ref={searchRef}
            label={t("nutrition.add.searchLabel")}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              if (off.state.kind !== "idle") off.reset();
            }}
            onKeyDown={(e) => {
              // Enter w polu = szukanie w OFF (formularz posiłku ma własne „Dodaj”).
              if (e.key === "Enter") {
                e.preventDefault();
                void off.search(q);
              }
            }}
            enterKeyHint="search"
            autoComplete="off"
            className="min-w-0 flex-1 basis-60"
          />
          <Button variant="secondary" onClick={() => void off.search(q)} disabled={off.state.kind === "loading" || q.length < 2}>
            {off.state.kind === "loading" ? t("nutrition.off.searching") : barcode ? t("nutrition.barcode.find") : t("nutrition.add.searchOff")}
          </Button>
        </div>
        <p className="text-sm text-muted">{t("nutrition.add.searchHint")}</p>
      </div>

      {q === "" ? (
        <>
          {eatAgain.length > 0 ? (
            <section aria-label={t("nutrition.add.eatAgain")} className="flex flex-col gap-1">
              <h3 className="text-sm font-semibold text-muted">{t("nutrition.add.eatAgain")}</h3>
              <p className="text-sm text-muted">{t("nutrition.add.eatAgainHint")}</p>
              <ul className="flex flex-wrap gap-2">
                {eatAgain.map((f) => (
                  <li key={f.id}>
                    <button
                      type="button"
                      onClick={() => onPickFood(f)}
                      aria-label={t("nutrition.add.pickFood", { name: foodLabel(f) })}
                      className="min-h-10 max-w-full truncate rounded-control border border-line px-3 text-md text-ink hover:bg-lane pointer-coarse:min-h-11"
                    >
                      {f.name}
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
          {favorites.length > 0 ? (
            <section aria-label={t("nutrition.add.favorites")} className="flex flex-col gap-1">
              <h3 className="text-sm font-semibold text-muted">{t("nutrition.add.favorites")}</h3>
              <FoodList foods={favorites} favorites={data.favorites} onPick={onPickFood} onToggle={(f) => void toggle(f)} />
            </section>
          ) : null}
          {data.recent.length > 0 ? (
            <section aria-label={t("nutrition.add.recent")} className="flex flex-col gap-1">
              <h3 className="text-sm font-semibold text-muted">{t("nutrition.add.recent")}</h3>
              <FoodList foods={data.recent} favorites={data.favorites} onPick={onPickFood} onToggle={(f) => void toggle(f)} />
            </section>
          ) : null}
        </>
      ) : (
        <section aria-label={t("nutrition.add.ownResults")} className="flex flex-col gap-1">
          <h3 className="text-sm font-semibold text-muted">{t("nutrition.add.ownResults")}</h3>
          {own.length > 0 ? (
            <FoodList foods={own} favorites={data.favorites} onPick={onPickFood} onToggle={(f) => void toggle(f)} frequent={(f) => isFrequentFood(f.id, usage)} />
          ) : (
            <EmptyState icon="search" text={t("nutrition.add.noOwnResults")} />
          )}
        </section>
      )}

      {generic.length > 0 ? (
        <section aria-label={t("nutrition.add.genericResults")} className="flex flex-col gap-1">
          <h3 className="text-sm font-semibold text-muted">{t("nutrition.add.genericResults")}</h3>
          <GenericList foods={generic} onPick={(f) => void pickGeneric(f)} />
          <ExternalLink href={GENERIC_FOODS_SOURCE.url} className="inline-flex min-h-10 pointer-coarse:min-h-11 w-fit items-center text-sm text-muted underline hover:text-ink">
            {t("nutrition.ai.genericSource")}
          </ExternalLink>
        </section>
      ) : null}

      {off.state.kind === "done" || off.state.kind === "error" ? (
        <section aria-label="Open Food Facts" className="flex flex-col gap-1">
          <h3 className="text-sm font-semibold text-muted">Open Food Facts</h3>
          <OffResults state={off.state} onPick={onPickOff} />
        </section>
      ) : null}
    </div>
  );
}
