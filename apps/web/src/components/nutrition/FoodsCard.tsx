"use client";

import { useState, type FormEvent } from "react";
import { recipePerServing } from "@wydolni/core/meals";
import type { Food } from "@wydolni/data/nutrition";
import { t } from "@wydolni/ui-tokens/i18n";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Field } from "@/components/ui/Field";
import { errorText } from "./entry";
import { checkNumber, fmt, toField } from "./format";
import { type DayData, type Repos, foodLabel, per100, recipeServing } from "./model";
import { OffAttribution } from "./OffSearch";
import { EditIcon, RemoveIcon, SectionTitle, Select, SmallButton, StarIcon } from "./ui";
import { Notice } from "@/components/ui/Notice";
import { EmptyState } from "@/components/ui/EmptyState";

type Props = { data: DayData; repos: Repos; onSaved: () => void };

/** Nowy albo edytowany własny produkt (wartości na 100 g, opcjonalnie porcja, sztuka i IG). */
function FoodForm({ repos, food, onDone }: { repos: Repos; food?: Food; onDone: () => void }) {
  const [v, setV] = useState({
    name: food?.name ?? "",
    brand: food?.brand ?? "",
    kcal: toField(food?.kcal_per_100g),
    protein: toField(food?.protein_g_per_100g),
    carbs: toField(food?.carbs_g_per_100g),
    fat: toField(food?.fat_g_per_100g),
    serving: toField(food?.serving_g),
    piece: toField(food?.piece_g),
    gi: toField(food?.glycemic_index, 0),
  });
  const [submitted, setSubmitted] = useState(false);
  const checks = {
    kcal: checkNumber(v.kcal, 0, 900, true),
    protein: checkNumber(v.protein, 0, 100),
    carbs: checkNumber(v.carbs, 0, 100),
    fat: checkNumber(v.fat, 0, 100),
    serving: checkNumber(v.serving, 1, 2000),
    piece: checkNumber(v.piece, 1, 2000),
    gi: checkNumber(v.gi, 0, 110),
  };
  const show = (k: keyof typeof checks, min: number, max: number) => (submitted ? errorText(checks[k], min, max) : undefined);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setSubmitted(true);
    if (!v.name.trim() || Object.values(checks).some((c) => c.error)) return;
    const values = {
      name: v.name.trim(),
      brand: v.brand.trim() || null,
      kcal_per_100g: checks.kcal.value ?? 0,
      protein_g_per_100g: checks.protein.value,
      carbs_g_per_100g: checks.carbs.value,
      fat_g_per_100g: checks.fat.value,
      serving_g: checks.serving.value,
      piece_g: checks.piece.value,
      glycemic_index: checks.gi.value === null ? null : Math.round(checks.gi.value),
    };
    if (food) await repos.nutrition.updateFood(food.id, values);
    else await repos.nutrition.addFood(values);
    onDone();
  }

  return (
    <form
      onSubmit={(e) => void submit(e)}
      className="flex flex-col gap-4 rounded-control border border-line p-4"
      noValidate
      aria-label={food ? t("nutrition.foods.edit", { name: food.name }) : t("nutrition.foods.add")}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t("nutrition.foods.name")} value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} error={submitted && !v.name.trim() ? t("nutrition.errors.required") : undefined} />
        <Field label={t("nutrition.foods.brand")} value={v.brand} onChange={(e) => setV({ ...v, brand: e.target.value })} hint={t("common.optional")} />
      </div>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <Field label={t("nutrition.foods.kcal")} inputMode="decimal" numeric value={v.kcal} onChange={(e) => setV({ ...v, kcal: e.target.value })} error={show("kcal", 0, 900)} />
        <Field label={t("nutrition.foods.protein")} inputMode="decimal" numeric value={v.protein} onChange={(e) => setV({ ...v, protein: e.target.value })} error={show("protein", 0, 100)} />
        <Field label={t("nutrition.foods.carbs")} inputMode="decimal" numeric value={v.carbs} onChange={(e) => setV({ ...v, carbs: e.target.value })} error={show("carbs", 0, 100)} />
        <Field label={t("nutrition.foods.fat")} inputMode="decimal" numeric value={v.fat} onChange={(e) => setV({ ...v, fat: e.target.value })} error={show("fat", 0, 100)} />
      </div>
      <div className="flex flex-col gap-1">
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <Field label={t("nutrition.foods.servingG")} inputMode="decimal" numeric value={v.serving} onChange={(e) => setV({ ...v, serving: e.target.value })} error={show("serving", 1, 2000)} />
          <Field label={t("nutrition.foods.pieceG")} inputMode="decimal" numeric value={v.piece} onChange={(e) => setV({ ...v, piece: e.target.value })} error={show("piece", 1, 2000)} />
          <Field label={t("nutrition.foods.gi")} inputMode="numeric" numeric enterKeyHint="done" value={v.gi} onChange={(e) => setV({ ...v, gi: e.target.value })} error={show("gi", 0, 110)} hint={t("nutrition.foods.giHint")} />
        </div>
        <p className="text-sm text-muted">{t("nutrition.foods.portionHint")}</p>
      </div>
      <div className="flex flex-wrap gap-3">
        <Button type="submit">{food ? t("nutrition.foods.saveChanges") : t("nutrition.foods.save")}</Button>
        <Button variant="secondary" onClick={onDone}>
          {t("nutrition.cancel")}
        </Button>
      </div>
    </form>
  );
}

type Row = { key: number; foodId: string; grams: string };

function RecipeForm({ data, repos, onDone }: { data: DayData; repos: Repos; onDone: () => void }) {
  const [name, setName] = useState("");
  const [servingsText, setServingsText] = useState("1");
  const [rows, setRows] = useState<Row[]>([{ key: 0, foodId: "", grams: "" }]);
  const [submitted, setSubmitted] = useState(false);
  const servings = checkNumber(servingsText, 0.5, 50, true);
  const byId = new Map(data.foods.map((f) => [f.id, f]));
  const parsed = rows.map((r) => ({ row: r, grams: checkNumber(r.grams, 1, 5000, true), food: byId.get(r.foodId) ?? null }));
  const valid = parsed.filter((p) => p.food && p.grams.value !== null);
  const perServing =
    servings.value !== null && valid.length > 0
      ? recipePerServing(
          valid.map((p) => ({ grams: p.grams.value!, food: per100(p.food!) })),
          servings.value,
        )
      : null;

  async function submit(e: FormEvent) {
    e.preventDefault();
    setSubmitted(true);
    if (!name.trim() || servings.error || parsed.some((p) => !p.food || p.grams.error)) return;
    await repos.nutrition.addRecipe({
      name,
      servings: servings.value!,
      ingredients: parsed.map((p) => ({ food_id: p.food!.id, grams: p.grams.value! })),
    });
    onDone();
  }

  const update = (key: number, patch: Partial<Row>) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));

  return (
    <form onSubmit={(e) => void submit(e)} className="flex flex-col gap-4 rounded-control border border-line p-4" noValidate>
      <div className="grid gap-4 sm:grid-cols-[2fr_1fr]">
        <Field label={t("nutrition.recipes.name")} value={name} onChange={(e) => setName(e.target.value)} error={submitted && !name.trim() ? t("nutrition.errors.required") : undefined} />
        <Field
          label={t("nutrition.recipes.servings")}
          inputMode="decimal"
          numeric
          value={servingsText}
          onChange={(e) => setServingsText(e.target.value)}
          error={submitted ? errorText(servings, 0.5, 50) : undefined}
        />
      </div>
      <ul className="flex flex-col gap-3">
        {parsed.map(({ row, grams, food }, i) => (
          <li key={row.key} className="grid grid-cols-[1fr_6rem_auto] items-end gap-2 sm:grid-cols-[1fr_8rem_auto]">
            <Select
              label={`${t("nutrition.recipes.ingredient")} ${i + 1}`}
              value={row.foodId}
              onChange={(e) => update(row.key, { foodId: e.target.value })}
              error={submitted && !food ? t("nutrition.errors.pick") : undefined}
            >
              <option value="">{t("nutrition.add.choose")}</option>
              {data.foods.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </Select>
            <Field
              label={t("nutrition.recipes.grams")}
              inputMode="decimal"
              numeric
              enterKeyHint={i === parsed.length - 1 ? "done" : "next"}
              value={row.grams}
              onChange={(e) => update(row.key, { grams: e.target.value })}
              error={submitted ? errorText(grams, 1, 5000) : undefined}
            />
            <SmallButton
              onClick={() => setRows((rs) => rs.filter((r) => r.key !== row.key))}
              disabled={rows.length === 1}
              aria-label={t("nutrition.recipes.removeIngredient")}
              className={submitted && (!food || grams.error) ? "self-center" : ""}
            >
              <RemoveIcon />
            </SmallButton>
          </li>
        ))}
      </ul>
      <div>
        <Button variant="ghost" onClick={() => setRows((rs) => [...rs, { key: Math.max(...rs.map((r) => r.key)) + 1, foodId: "", grams: "" }])}>
          {t("nutrition.recipes.addIngredient")}
        </Button>
      </div>
      {perServing ? (
        <p className="font-numeric text-md text-ink" aria-live="polite">
          {t("nutrition.recipes.perServing", {
            kcal: fmt(perServing.kcal, 0),
            protein: fmt(perServing.proteinG),
            carbs: fmt(perServing.carbsG),
            fat: fmt(perServing.fatG),
          })}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-3">
        <Button type="submit">{t("nutrition.recipes.save")}</Button>
        <Button variant="secondary" onClick={onDone}>
          {t("nutrition.cancel")}
        </Button>
      </div>
    </form>
  );
}

export function FoodsCard({ data, repos, onSaved }: Props) {
  const [form, setForm] = useState<"food" | "recipe" | null>(null);
  const [editing, setEditing] = useState<string | null>(null);

  const close = () => {
    setForm(null);
    onSaved();
  };

  async function removeFood(id: string) {
    await repos.nutrition.removeFood(id);
    onSaved();
  }

  async function removeRecipe(id: string) {
    await repos.nutrition.removeRecipe(id);
    onSaved();
  }

  async function toggleFavorite(id: string) {
    await repos.nutrition.toggleFavorite(id);
    onSaved();
  }

  return (
    <Card className="flex flex-col gap-5" aria-labelledby="foods-title">
      <SectionTitle id="foods-title">{t("nutrition.foods.title")}</SectionTitle>

      <section className="flex flex-col gap-3" aria-labelledby="products-title">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 id="products-title" className="text-md font-semibold text-ink">
            {t("nutrition.foods.products")}
          </h3>
          {form !== "food" ? (
            <Button variant="secondary" onClick={() => setForm("food")}>
              {t("nutrition.foods.add")}
            </Button>
          ) : null}
        </div>
        {form === "food" ? <FoodForm repos={repos} onDone={close} /> : null}
        {data.foods.length === 0 ? (
          <EmptyState icon="nutrition" text={t("nutrition.foods.empty")} />
        ) : (
          <ul className="flex flex-col">
            {data.foods.map((f) => {
              const fav = data.favorites.has(f.id);
              const extra = [
                f.serving_g ? t("nutrition.foods.portionLine", { value: fmt(f.serving_g) }) : null,
                f.piece_g ? t("nutrition.foods.pieceLine", { value: fmt(f.piece_g) }) : null,
                f.glycemic_index !== null ? t("nutrition.foods.giLine", { value: f.glycemic_index }) : null,
              ].filter(Boolean);
              return editing === f.id ? (
                <li key={f.id} className="py-2">
                  <FoodForm
                    repos={repos}
                    food={f}
                    onDone={() => {
                      setEditing(null);
                      onSaved();
                    }}
                  />
                </li>
              ) : (
                <li key={f.id} className="flex items-center gap-1 border-b border-line py-2 last:border-b-0">
                  <div className="flex min-w-0 flex-1 flex-col">
                    <span className="text-md text-ink">{foodLabel(f)}</span>
                    <span className="font-numeric text-sm text-muted">
                      {t("nutrition.foods.per100", {
                        kcal: fmt(f.kcal_per_100g, 0),
                        protein: fmt(f.protein_g_per_100g ?? 0),
                        carbs: fmt(f.carbs_g_per_100g ?? 0),
                        fat: fmt(f.fat_g_per_100g ?? 0),
                      })}
                    </span>
                    {extra.length > 0 ? <span className="font-numeric text-sm text-muted">{extra.join(" · ")}</span> : null}
                    {f.off_code ? <OffAttribution code={f.off_code} /> : null}
                  </div>
                  <SmallButton
                    onClick={() => void toggleFavorite(f.id)}
                    aria-pressed={fav}
                    aria-label={t("nutrition.add.favoriteToggle", { name: f.name })}
                    className={fav ? "text-ink" : undefined}
                  >
                    <StarIcon filled={fav} />
                  </SmallButton>
                  <SmallButton onClick={() => setEditing(f.id)} aria-label={t("nutrition.foods.edit", { name: f.name })}>
                    <EditIcon />
                  </SmallButton>
                  <SmallButton onClick={() => void removeFood(f.id)} aria-label={t("nutrition.removeItem", { name: f.name })}>
                    <RemoveIcon />
                  </SmallButton>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="flex flex-col gap-3 border-t border-line pt-4" aria-labelledby="recipes-title">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 id="recipes-title" className="text-md font-semibold text-ink">
            {t("nutrition.recipes.title")}
          </h3>
          {form !== "recipe" && data.foods.length > 0 ? (
            <Button variant="secondary" onClick={() => setForm("recipe")}>
              {t("nutrition.recipes.add")}
            </Button>
          ) : null}
        </div>
        {data.foods.length === 0 ? <Notice>{t("nutrition.recipes.needFoods")}</Notice> : null}
        {form === "recipe" ? <RecipeForm data={data} repos={repos} onDone={close} /> : null}
        {data.recipes.length === 0 ? (
          <EmptyState icon="nutrition" text={t("nutrition.recipes.empty")} />
        ) : (
          <ul className="flex flex-col">
            {data.recipes.map((r) => {
              const { perServing, missing } = recipeServing(r, data.foods);
              return (
                <li key={r.id} className="flex items-center gap-2 border-b border-line py-2 last:border-b-0">
                  <div className="flex min-w-0 flex-1 flex-col">
                    <span className="text-md text-ink">{r.name}</span>
                    <span className="font-numeric text-sm text-muted">
                      {t("nutrition.recipes.perServing", {
                        kcal: fmt(perServing.kcal, 0),
                        protein: fmt(perServing.proteinG),
                        carbs: fmt(perServing.carbsG),
                        fat: fmt(perServing.fatG),
                      })}
                    </span>
                    {missing > 0 ? <span className="text-sm text-warn">{t("nutrition.recipes.missing")}</span> : null}
                  </div>
                  <SmallButton onClick={() => void removeRecipe(r.id)} aria-label={t("nutrition.removeItem", { name: r.name })}>
                    <RemoveIcon />
                  </SmallButton>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </Card>
  );
}
