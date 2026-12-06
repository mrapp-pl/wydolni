"use client";

import { useState, type FormEvent } from "react";
import { addDays, isDay } from "@wydolni/core/local-day";
import { MEAL_TYPES, mealToItem, type LastMeal, type Meal, type MealType } from "@wydolni/data/nutrition";
import type { MealGroup } from "@wydolni/data/nutrition-day";
import { t } from "@wydolni/ui-tokens/i18n";
import { Button } from "@/components/ui/Button";
import { dayLabel } from "@/components/plan/format";
import { Card } from "@/components/ui/Card";
import { Field } from "@/components/ui/Field";
import { AddMealForm } from "./AddMealForm";
import { fmt } from "./format";
import { MealEditForm } from "./MealEditForm";
import type { DayData, DayModel, Repos } from "./model";
import { EditIcon, Kcal, RemoveIcon, SectionTitle, Select, SmallButton } from "./ui";
import { Badge } from "@/components/ui/Badge";

type Props = { data: DayData; model: DayModel; repos: Repos; onSaved: () => void };

function amount(meal: Meal): string | null {
  const grams = meal.grams !== null ? t("nutrition.grams", { value: fmt(meal.grams, 0) }) : null;
  if (meal.amount_unit === "piece" && meal.servings !== null) return [t("nutrition.meals.pieces", { value: fmt(meal.servings) }), grams].filter(Boolean).join(" · ");
  if (meal.servings !== null && (meal.amount_unit === "serving" || meal.recipe_id)) {
    return [t("nutrition.meals.servings", { value: fmt(meal.servings) }), meal.recipe_id ? null : grams].filter(Boolean).join(" · ");
  }
  return grams;
}

/** Ocena pory dnia: liczba w neutralnej plakietce + słowny opis (kolor nie niesie znaczenia). */
function ScoreBadge({ group }: { group: MealGroup }) {
  if (!group.score) return null;
  return (
    <Badge className="font-numeric min-h-6" title={t("nutrition.meals.scoreLabel", { value: group.score.score })}>
      <span aria-hidden="true">{t("nutrition.meals.score", { value: group.score.score })}</span>
      <span className="sr-only">{t("nutrition.meals.scoreLabel", { value: group.score.score })}</span>
    </Badge>
  );
}

function reasonsText(group: MealGroup): string | null {
  const reasons = group.score?.reasons.filter((r) => r.effect !== 0 || r.code === "preWorkout" || r.code === "sugarNatural") ?? [];
  return reasons.length > 0 ? reasons.map((r) => t(`nutrition.quality.reasons.${r.code}`)).join(" · ") : null;
}

/** Kopiowanie z innego dnia (domyślnie z wczoraj) albo z tego dnia na inny: cały dzień albo jedna pora. */
function CopyPanel({ day, repos, onDone }: { day: string; repos: Repos; onDone: (message: string, undoIds?: string[]) => void }) {
  const [direction, setDirection] = useState<"from" | "to">("from");
  const [other, setOther] = useState(addDays(day, -1));
  const [what, setWhat] = useState<"all" | MealType>("all");

  function changeDirection(next: "from" | "to") {
    setDirection(next);
    setOther(addDays(day, next === "from" ? -1 : 1));
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!isDay(other) || other === day) return;
    const [fromDay, toDay] = direction === "from" ? [other, day] : [day, other];
    const ids = await repos.nutrition.copyMealsTracked(fromDay, toDay, { fromType: what === "all" ? null : what });
    if (ids.length === 0) return onDone(t("nutrition.meals.copyNothing"));
    onDone(direction === "from" ? t("nutrition.meals.copied", { count: ids.length }) : t("nutrition.meals.copiedTo", { count: ids.length, day: other }), ids);
  }

  return (
    <form onSubmit={(e) => void submit(e)} className="flex flex-wrap items-end gap-3 rounded-control border border-line p-4" aria-label={t("nutrition.meals.copyDay")}>
      <Select label={t("nutrition.meals.copyDirection")} value={direction} onChange={(e) => changeDirection(e.target.value as "from" | "to")} className="min-w-0 basis-56">
        <option value="from">{t("nutrition.meals.copyDirFrom")}</option>
        <option value="to">{t("nutrition.meals.copyDirTo")}</option>
      </Select>
      <Field label={t(direction === "from" ? "nutrition.meals.copyFrom" : "nutrition.meals.copyTo")} type="date" value={other} max={direction === "from" ? day : undefined} onChange={(e) => setOther(e.target.value)} className="min-w-0 basis-44" />
      <Select label={t("nutrition.meals.copyWhat")} value={what} onChange={(e) => setWhat(e.target.value as "all" | MealType)} className="min-w-0 basis-48">
        <option value="all">{t("nutrition.meals.copyAll")}</option>
        {MEAL_TYPES.map((type) => (
          <option key={type} value={type}>
            {t(`nutrition.meals.types.${type}`)}
          </option>
        ))}
      </Select>
      <Button type="submit" variant="secondary">
        {t("nutrition.meals.copySubmit")}
      </Button>
    </form>
  );
}

/** Zapis pory dnia jako szablonu (nazwa domyślnie = nazwa pory). */
function TemplateForm({ group, repos, onDone }: { group: MealGroup; repos: Repos; onDone: (message: string | null) => void }) {
  const [name, setName] = useState(t(`nutrition.meals.types.${group.type}`));
  const [submitted, setSubmitted] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setSubmitted(true);
    if (!name.trim()) return;
    await repos.nutrition.saveTemplate(name, group.type, group.meals.map(mealToItem));
    onDone(t("nutrition.meals.templateSaved", { name: name.trim() }));
  }

  return (
    <form onSubmit={(e) => void submit(e)} className="flex flex-wrap items-end gap-3 py-2" aria-label={t("nutrition.meals.saveTemplateFor", { meal: t(`nutrition.meals.types.${group.type}`) })}>
      <Field
        label={t("nutrition.meals.templateName")}
        value={name}
        onChange={(e) => setName(e.target.value)}
        error={submitted && !name.trim() ? t("nutrition.errors.required") : undefined}
        className="min-w-0 flex-1 basis-56"
      />
      <Button type="submit" variant="secondary">
        {t("nutrition.meals.saveTemplate")}
      </Button>
      <Button variant="ghost" onClick={() => onDone(null)}>
        {t("nutrition.cancel")}
      </Button>
    </form>
  );
}

/**
 * „Jak ostatnio”: pory, których dziś jeszcze nie ma, a były zapisane w ostatnich 14 dniach — jedno kliknięcie
 * kopiuje całą porę z tamtego dnia (jak „zjedz to samo” w aplikacjach do liczenia kalorii).
 */
function LastMeals({ items, day, onAdd }: { items: LastMeal[]; day: string; onAdd: (item: LastMeal, when: string) => void }) {
  if (items.length === 0) return null;
  return (
    <section aria-labelledby="last-meals-title" className="flex flex-col gap-1">
      <h3 id="last-meals-title" className="text-sm font-semibold text-muted">
        {t("nutrition.meals.lastTitle")}
      </h3>
      <ul className="flex flex-col">
        {items.map((item) => {
          const meal = t(`nutrition.meals.types.${item.type}`);
          const when = item.fromDay === addDays(day, -1) ? t("nutrition.meals.yesterday") : dayLabel(item.fromDay);
          const names = item.names.join(", ");
          return (
            <li key={item.type} className="flex items-center gap-2 border-b border-line py-2 last:border-b-0">
              <div className="flex min-w-0 flex-1 flex-col">
                <span className="text-sm text-muted">{t("nutrition.meals.lastWhen", { meal, when })}</span>
                <span className="truncate text-md text-ink">{names}</span>
              </div>
              <Kcal value={fmt(item.kcal, 0)} className="px-1 text-md text-muted" />
              <Button variant="secondary" size="sm" onClick={() => onAdd(item, when)} aria-label={t("nutrition.meals.lastAddLabel", { meal, when, names })}>
                {t("nutrition.meals.lastAdd")}
              </Button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function MealsCard({ data, model, repos, onSaved }: Props) {
  const [adding, setAdding] = useState(false);
  const [copying, setCopying] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [templateFor, setTemplateFor] = useState<MealType | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [undoIds, setUndoIds] = useState<string[]>([]);

  async function undoCopy() {
    await repos.nutrition.removeMeals(undoIds);
    setUndoIds([]);
    setStatus(null);
    onSaved();
  }

  async function remove(id: string) {
    await repos.nutrition.removeMeal(id);
    onSaved();
  }

  async function addLast(item: LastMeal, when: string) {
    await repos.nutrition.copyMeals(item.fromDay, data.day, { fromType: item.type });
    setStatus(t("nutrition.meals.lastAdded", { meal: t(`nutrition.meals.types.${item.type}`), when }));
    onSaved();
  }

  // Pory już zapisane tego dnia nie są podpowiadane; najwyżej cztery, w kolejności pór dnia.
  const lastMeals = data.lastMeals.filter((l) => !model.groups.some((g) => g.type === l.type)).slice(0, 4);

  async function copyYesterday() {
    const count = await repos.nutrition.copyMeals(addDays(data.day, -1), data.day);
    setStatus(count > 0 ? t("nutrition.meals.copied", { count }) : t("nutrition.meals.copyNothing"));
    onSaved();
  }

  return (
    <Card id="meals" className="scroll-mt-20 flex flex-col gap-4" aria-labelledby="meals-title">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SectionTitle id="meals-title">{t("nutrition.meals.title")}</SectionTitle>
        <div className="flex flex-wrap gap-2">
          {!copying ? (
            <Button variant="ghost" onClick={() => setCopying(true)}>
              {t("nutrition.meals.copyDay")}
            </Button>
          ) : null}
          {!adding ? <Button onClick={() => setAdding(true)}>{t("nutrition.add.open")}</Button> : null}
        </div>
      </div>

      {copying ? (
        <CopyPanel
          day={data.day}
          repos={repos}
          onDone={(message, ids) => {
            setStatus(message);
            setUndoIds(ids ?? []);
            setCopying(false);
            onSaved();
          }}
        />
      ) : null}

      {adding ? <AddMealForm data={data} repos={repos} onClose={() => setAdding(false)} onSaved={onSaved} /> : null}

      {status ? (
        <p role="status" className="flex flex-wrap items-center gap-3 text-md text-ink">
          {status}
          {undoIds.length > 0 ? (
            <Button variant="ghost" onClick={() => void undoCopy()}>
              {t("nutrition.meals.undo")}
            </Button>
          ) : null}
        </p>
      ) : null}

      {model.groups.length === 0 ? (
        <div className="flex flex-wrap items-center gap-3">
          <p className="text-md text-muted">{t("nutrition.meals.empty")}</p>
          <Button variant="secondary" onClick={() => void copyYesterday()}>
            {t("nutrition.meals.copyFromYesterday")}
          </Button>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {model.groups.map((g) => {
            const label = t(`nutrition.meals.types.${g.type}`);
            const reasons = reasonsText(g);
            return (
              <section key={g.type} aria-label={label} className="flex flex-col">
                <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-line pb-1">
                  <div className="flex min-w-0 items-center gap-2">
                    <h3 className="text-md font-semibold text-ink">{label}</h3>
                    <ScoreBadge group={g} />
                  </div>
                  <Kcal value={fmt(g.totals.kcal, 0)} className="text-md text-muted" />
                </div>
                {reasons ? <p className="pt-1 text-sm text-muted">{reasons}</p> : null}
                <ul className="flex flex-col">
                  {g.meals.map((m) =>
                    editing === m.id ? (
                      <li key={m.id} className="py-2">
                        <MealEditForm
                          meal={m}
                          data={data}
                          repos={repos}
                          onDone={() => {
                            setEditing(null);
                            onSaved();
                          }}
                        />
                      </li>
                    ) : (
                      <li key={m.id} className="flex items-center gap-1 border-b border-line py-2 last:border-b-0">
                        <div className="flex min-w-0 flex-1 flex-col">
                          <span className="truncate text-md text-ink">{m.name}</span>
                          <span className="font-numeric text-sm text-muted">
                            {[amount(m), t("nutrition.macroLine", { protein: fmt(m.protein_g ?? 0), carbs: fmt(m.carbs_g ?? 0), fat: fmt(m.fat_g ?? 0) })]
                              .filter(Boolean)
                              .join(" · ")}
                          </span>
                        </div>
                        <Kcal value={fmt(m.kcal ?? 0, 0)} className="px-1 text-md font-semibold text-ink" />
                        <SmallButton onClick={() => setEditing(m.id)} aria-label={t("nutrition.meals.edit", { name: m.name })}>
                          <EditIcon />
                        </SmallButton>
                        <SmallButton onClick={() => void remove(m.id)} aria-label={t("nutrition.removeItem", { name: m.name })}>
                          <RemoveIcon />
                        </SmallButton>
                      </li>
                    ),
                  )}
                </ul>
                {templateFor === g.type ? (
                  <TemplateForm
                    group={g}
                    repos={repos}
                    onDone={(message) => {
                      setTemplateFor(null);
                      if (message) {
                        setStatus(message);
                        onSaved();
                      }
                    }}
                  />
                ) : (
                  <div>
                    <SmallButton onClick={() => setTemplateFor(g.type)} aria-label={t("nutrition.meals.saveTemplateFor", { meal: label })}>
                      {t("nutrition.meals.saveTemplate")}
                    </SmallButton>
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}

      {!adding ? <LastMeals items={lastMeals} day={data.day} onAdd={(item, when) => void addLast(item, when)} /> : null}
    </Card>
  );
}
