"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { addDays, isDay } from "@wydolni/core/local-day";
import { copyOverlap, copySourceDays, defaultCopySource, MAX_COPY_RANGE_DAYS, MIN_COPY_RANGE_DAYS, planRangeCopy, type FoodLogEntry } from "@wydolni/core/food-log";
import { mealBalanceNotes } from "@wydolni/core/meal-score";
import { eatenNowIso, mealRowTitle } from "@wydolni/core/meal-time";
import { mealTimeline } from "@wydolni/core/meal-timeline";
import { trainingTimeline } from "@wydolni/core/training-meals";
import { templateTotals } from "@wydolni/core/meal-template";
import { MEAL_TYPES, mealToItem, parseTemplateItems, type LastMeal, type Meal, type MealTemplate, type MealType } from "@wydolni/data/nutrition";
import type { MealGroup } from "@wydolni/data/nutrition-day";
import { t, tp } from "@wydolni/ui-tokens/i18n";
import { Button } from "@/components/ui/Button";
import { dayLabel, durationLabel } from "@/components/plan/format";
import { Card } from "@/components/ui/Card";
import { SaveError } from "@/components/ui/SaveError";
import { Field } from "@/components/ui/Field";
import { focusInvalidSoon } from "@/components/ui/FormErrors";
import { Notice } from "@/components/ui/Notice";
import { useSave } from "@/components/ui/useSave";
import { AddMealForm } from "./AddMealForm";
import { fmt } from "./format";
import { MealEditForm } from "./MealEditForm";
import { MealTimeQuickForm } from "./MealTimeQuickForm";
import type { DayData, DayModel, Repos } from "./model";
import { TimelineSession } from "./TrainingMeals";
import { EditIcon, Kcal, RemoveIcon, SectionTitle, Segmented, Select, SmallButton } from "./ui";
import { EmptyState } from "@/components/ui/EmptyState";

type Props = {
  data: DayData;
  model: DayModel;
  repos: Repos;
  onSaved: () => void;
  /** Hides the meal now and deletes it after the undo window (see `usePendingDelete`). */
  onRemove: (id: string) => void;
  /** The meal removed last and still undoable, or null. */
  removed: { id: string; name: string } | null;
  /** Names of meals of this day that could not be deleted and are back on the list. */
  notRemoved?: readonly string[];
  onUndoRemove: (id: string) => void;
  /** Goes up by one each time a link, chip or shortcut asks for the add-meal form; 0 = nobody asked. */
  openAdd?: number;
};

function amount(meal: Meal): string | null {
  const grams = meal.grams !== null ? t("nutrition.grams", { value: fmt(meal.grams, 0) }) : null;
  if (meal.amount_unit === "piece" && meal.servings !== null) return [t("nutrition.meals.pieces", { value: fmt(meal.servings, 2) }), grams].filter(Boolean).join(" · ");
  if (meal.servings !== null && (meal.amount_unit === "serving" || meal.recipe_id)) {
    return [t("nutrition.meals.servings", { value: fmt(meal.servings, 2) }), meal.recipe_id ? null : grams].filter(Boolean).join(" · ");
  }
  return grams;
}

/** Neutral notes about the meal (no 1–10 number, no "good/bad"), from the core score reasons. */
function reasonsText(group: MealGroup): string | null {
  const notes = mealBalanceNotes(group.score);
  return notes.length > 0 ? notes.map((code) => t(`nutrition.quality.reasons.${code}`)).join(" · ") : null;
}

/** What is left of today's target (kcal and protein); null without a target. */
function remainingOf(model: DayModel): { kcal: number; proteinG: number } | null {
  if (!model.target) return null;
  return { kcal: model.target.kcal - model.eaten.kcal, proteinG: model.target.macros.proteinG - model.eaten.proteinG };
}

/**
 * Copy from another day onto this one (or from this day onto another): pick a day that has meals (preselected: the
 * same weekday last week, else yesterday), tick the meal types, and confirm when the copy would duplicate entries.
 */
export function CopyPanel({ day, repos, onDone }: { day: string; repos: Repos; onDone: (message: string, undoIds?: string[]) => void }) {
  const [log, setLog] = useState<FoodLogEntry[] | null>(null);
  const [direction, setDirection] = useState<"from" | "to" | "range">("from");
  const [picked, setPicked] = useState("");
  const [skipped, setSkipped] = useState<string[]>([]);
  const [confirming, setConfirming] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    repos.nutrition
      .copyLog(day)
      .then((entries) => active && setLog(entries))
      .catch(() => active && setLoadFailed(true));
    return () => {
      active = false;
    };
  }, [repos, day, attempt]);

  const sources = useMemo(() => copySourceDays(log ?? [], day), [log, day]);
  const other = direction === "from" ? (sources.some((s) => s.day === picked) ? picked : (defaultCopySource(sources, day) ?? "")) : picked || addDays(day, 1);
  const fromDay = direction === "from" ? other : day;
  const toDay = direction === "from" ? day : other;
  const present = MEAL_TYPES.filter((type) => (log ?? []).some((e) => e.day === fromDay && e.mealType === type));
  const chosen = present.filter((type) => !skipped.includes(type));
  const valid = isDay(other) && other !== day && chosen.length > 0;
  const overlap = valid ? copyOverlap(log ?? [], fromDay, toDay, chosen) : 0;

  function reset(next: { direction?: "from" | "to" | "range"; picked?: string }) {
    if (next.direction) setDirection(next.direction);
    setPicked(next.picked ?? "");
    setSkipped([]);
    setConfirming(false);
  }

  async function copy() {
    setCopyFailed(false);
    const ids: string[] = [];
    try {
      for (const type of chosen) ids.push(...(await repos.nutrition.copyMealsTracked(fromDay, toDay, { fromType: type })));
    } catch {
      // Some types may already be copied: refresh is the parent's job via onDone; here just say it failed and keep the form.
      setCopyFailed(true);
      return;
    }
    if (ids.length === 0) return onDone(t("nutrition.meals.copyNothing"));
    onDone(direction === "from" ? tp("nutrition.meals.copied", ids.length) : tp("nutrition.meals.copiedTo", ids.length, { day: other }), ids);
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!valid) return;
    if (overlap > 0 && !confirming) return setConfirming(true);
    void copy();
  }

  if (loadFailed) {
    return (
      <div className="flex flex-wrap items-center gap-3 rounded-control border border-line p-4">
        <p role="alert" className="text-md text-ink">
          {t("nutrition.meals.copyLoadFailed")}
        </p>
        <Button variant="secondary" onClick={() => {
            setLoadFailed(false);
            setAttempt((n) => n + 1);
          }}>
          {t("common.retry")}
        </Button>
      </div>
    );
  }
  if (log === null) {
    return (
      <p role="status" className="rounded-control border border-line p-4 text-md text-muted">
        {t("nutrition.meals.copyLoading")}
      </p>
    );
  }
  if (direction === "from" && sources.length === 0) {
    return (
      <div className="flex flex-wrap items-center gap-3 rounded-control border border-line p-4">
        <p role="status" className="text-md text-muted">
          {t("nutrition.meals.copyNoSources")}
        </p>
        <Button variant="secondary" onClick={() => reset({ direction: "to" })}>
          {t("nutrition.meals.copyDirTo")}
        </Button>
      </div>
    );
  }

  const directionSelect = (
    <Select label={t("nutrition.meals.copyDirection")} value={direction} onChange={(e) => reset({ direction: e.target.value as "from" | "to" | "range" })} className="min-w-0 basis-56">
      <option value="from">{t("nutrition.meals.copyDirFrom")}</option>
      <option value="to">{t("nutrition.meals.copyDirTo")}</option>
      <option value="range">{t("nutrition.meals.copyDirRange")}</option>
    </Select>
  );
  if (direction === "range") return <RangeCopyForm day={day} log={log} repos={repos} onDone={onDone} directionSelect={directionSelect} />;

  return (
    <form onSubmit={submit} className="flex flex-col gap-3 rounded-control border border-line p-4" aria-label={t("nutrition.meals.copyDay")}>
      <div className="flex flex-wrap items-end gap-3">
        {directionSelect}
        {direction === "from" ? (
          <Select label={t("nutrition.meals.copyPickDay")} value={other} onChange={(e) => reset({ picked: e.target.value })} className="min-w-0 basis-56">
            {sources.map((s) => (
              <option key={s.day} value={s.day}>
                {t("nutrition.meals.copyDayOption", { day: dayLabel(s.day), entries: tp("nutrition.meals.copyEntries", s.count) })}
              </option>
            ))}
          </Select>
        ) : (
          <Field label={t("nutrition.meals.copyTo")} type="date" value={other} onChange={(e) => reset({ picked: e.target.value })} className="min-w-0 basis-44" />
        )}
      </div>
      <fieldset className="flex flex-wrap gap-x-4 gap-y-1">
        <legend className="text-sm font-medium text-ink">{t("nutrition.meals.copyWhichMeals")}</legend>
        {present.map((type) => (
          <label key={type} className="flex min-h-11 items-center gap-2 text-md text-ink">
            <input
              type="checkbox"
              checked={!skipped.includes(type)}
              onChange={(e) => {
                setSkipped(e.target.checked ? skipped.filter((s) => s !== type) : [...skipped, type]);
                setConfirming(false);
              }}
              className="size-5 accent-accent"
            />
            {t(`nutrition.meals.types.${type}`)}
          </label>
        ))}
      </fieldset>
      <p className="text-sm text-muted">{t("nutrition.meals.copyKeepsTime")}</p>
      {present.length > 0 && chosen.length === 0 ? (
        <p role="status" className="text-sm text-muted">
          {t("nutrition.meals.copyPickMeal")}
        </p>
      ) : null}
      {confirming ? (
        <p role="alert" className="text-md text-ink">
          {tp("nutrition.meals.copyAlready", overlap)}
        </p>
      ) : null}
      {copyFailed ? (
        <p role="alert" className="text-md text-ink">
          {t("nutrition.meals.copyFailed")}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" variant="secondary" disabled={!valid}>
          {confirming ? t("nutrition.meals.copyAnyway") : t("nutrition.meals.copySubmit")}
        </Button>
      </div>
    </form>
  );
}

/**
 * Copy 2–7 consecutive days onto the days starting at a chosen date: meal types and times stay, days that already
 * have entries are skipped or topped up (the user picks and sees which), a failure rolls the new entries back, and
 * `onDone` gets the new ids so the parent can offer an undo. The plan comes from `planRangeCopy` in core.
 */
function RangeCopyForm({ day, log, repos, onDone, directionSelect }: { day: string; log: FoodLogEntry[]; repos: Repos; onDone: (message: string, undoIds?: string[]) => void; directionSelect: ReactNode }) {
  const [fromStart, setFromStart] = useState(addDays(day, -7));
  const [days, setDays] = useState(7);
  const [toStart, setToStart] = useState(day);
  const [onExisting, setOnExisting] = useState<"skip" | "merge">("skip");
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const plan = useMemo(() => planRangeCopy(log, { fromStart, days, toStart, onExisting }), [log, fromStart, days, toStart, onExisting]);
  const valid = isDay(fromStart) && isDay(toStart) && fromStart !== toStart;

  async function copy() {
    setFailed(false);
    setBusy(true);
    const ids: string[] = [];
    try {
      for (const d of plan.days) if (!d.skipped) ids.push(...(await repos.nutrition.copyMealsTracked(d.fromDay, d.toDay)));
    } catch {
      // All or nothing: take back what this run already added, so a retry does not duplicate it.
      await repos.nutrition.removeMeals(ids).catch(() => undefined);
      setFailed(true);
      setBusy(false);
      return;
    }
    setBusy(false);
    if (ids.length === 0) return onDone(t("nutrition.meals.copyNothing"));
    onDone(tp("nutrition.meals.copiedRange", ids.length, { days: plan.copiedDays }), ids);
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (plan.entries > 0 && !busy) void copy();
      }}
      className="flex flex-col gap-3 rounded-control border border-line p-4"
      aria-label={t("nutrition.meals.copyDay")}
    >
      <div className="flex flex-wrap items-end gap-3">
        {directionSelect}
        <Field label={t("nutrition.meals.copyRangeFrom")} type="date" value={fromStart} onChange={(e) => setFromStart(e.target.value)} className="min-w-0 basis-44" />
        <Select label={t("nutrition.meals.copyRangeDays")} value={String(days)} onChange={(e) => setDays(Number(e.target.value))} className="min-w-0 basis-32">
          {Array.from({ length: MAX_COPY_RANGE_DAYS - MIN_COPY_RANGE_DAYS + 1 }, (_, i) => MIN_COPY_RANGE_DAYS + i).map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </Select>
        <Field label={t("nutrition.meals.copyRangeTo")} type="date" value={toStart} onChange={(e) => setToStart(e.target.value)} className="min-w-0 basis-44" />
      </div>
      <fieldset className="flex flex-wrap gap-x-4 gap-y-1">
        <legend className="text-sm font-medium text-ink">{t("nutrition.meals.copyRangeExisting")}</legend>
        {(["skip", "merge"] as const).map((mode) => (
          <label key={mode} className="flex min-h-11 items-center gap-2 text-md text-ink">
            <input type="radio" name="range-existing" checked={onExisting === mode} onChange={() => setOnExisting(mode)} className="size-5 accent-accent" />
            {t(`nutrition.meals.copyRangeExisting_${mode}`)}
          </label>
        ))}
      </fieldset>
      {!valid ? (
        <p role="status" className="text-sm text-muted">
          {t("nutrition.meals.copyRangeInvalid")}
        </p>
      ) : plan.days.length === 0 ? (
        <p role="status" className="text-sm text-muted">
          {t("nutrition.meals.copyRangeEmpty")}
        </p>
      ) : (
        <ul className="flex flex-col gap-1 text-md text-ink" aria-label={t("nutrition.meals.copyRangePlan")}>
          {plan.days.map((d) => (
            <li key={d.fromDay}>
              {t("nutrition.meals.copyRangeRow", { from: dayLabel(d.fromDay), to: dayLabel(d.toDay), entries: tp("nutrition.meals.copyEntries", d.count) })}
              {d.skipped ? ` — ${t("nutrition.meals.copyRangeSkipped")}` : d.existing > 0 ? ` — ${t("nutrition.meals.copyRangeMerged")}` : ""}
            </li>
          ))}
        </ul>
      )}
      {failed ? (
        <p role="alert" className="text-md text-ink">
          {t("nutrition.meals.copyFailed")}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" variant="secondary" disabled={!valid || plan.entries === 0 || busy}>
          {t("nutrition.meals.copySubmit")}
        </Button>
      </div>
    </form>
  );
}

/** Zapis pory dnia jako szablonu (nazwa domyślnie = nazwa pory). */
function TemplateForm({ group, repos, onDone }: { group: MealGroup; repos: Repos; onDone: (message: string | null) => void }) {
  const [name, setName] = useState(t(`nutrition.meals.types.${group.type}`));
  const [submitted, setSubmitted] = useState(false);
  const save = useSave();

  async function submit(e: FormEvent) {
    e.preventDefault();
    setSubmitted(true);
    focusInvalidSoon(e.currentTarget as HTMLFormElement);
    if (!name.trim()) return;
    if (!(await save.run(() => repos.nutrition.saveTemplate(name, group.type, group.meals.map(mealToItem))))) return;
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
      <Button type="submit" variant="secondary" disabled={save.busy}>
        {t("nutrition.meals.saveTemplate")}
      </Button>
      <Button variant="ghost" onClick={() => onDone(null)}>
        {t("nutrition.cancel")}
      </Button>
      <SaveError show={save.error} />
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
                <span className="line-clamp-2 text-md break-words text-ink">{names}</span>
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

/** Most templates shown for one-tap adding on the day screen; the full list stays in the add-meal form. */
export const QUICK_TEMPLATE_LIMIT = 4;

/** Saved templates: one tap adds the template to the day at normal size (editable afterwards, undo offered). */
function QuickTemplates({ templates, onAdd }: { templates: MealTemplate[]; onAdd: (tpl: MealTemplate) => void }) {
  if (templates.length === 0) return null;
  return (
    <section aria-labelledby="quick-templates-title" className="flex flex-col gap-1">
      <h3 id="quick-templates-title" className="text-sm font-semibold text-muted">
        {t("nutrition.meals.quickTemplatesTitle")}
      </h3>
      <ul className="flex flex-col">
        {templates.slice(0, QUICK_TEMPLATE_LIMIT).map((tpl) => (
          <li key={tpl.id} className="flex items-center gap-2 border-b border-line py-2 last:border-b-0">
            <span className="min-w-0 flex-1 truncate text-md text-ink">{tpl.name}</span>
            <Kcal value={fmt(templateTotals(parseTemplateItems(tpl.items)).kcal, 0)} className="px-1 text-md text-muted" />
            <Button variant="secondary" size="sm" onClick={() => onAdd(tpl)} aria-label={t("nutrition.add.addTemplateItem", { name: tpl.name })}>
              {t("nutrition.add.addTemplate")}
            </Button>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function MealsCard({ data, model, repos, onSaved, onRemove, removed, notRemoved = [], onUndoRemove, openAdd = 0 }: Props) {
  const [adding, setAdding] = useState(openAdd > 0);
  // Every new request (chip, shortcut, link from Today) opens the form, also after it was closed on this screen.
  const [seenOpenAdd, setSeenOpenAdd] = useState(openAdd);
  if (openAdd !== seenOpenAdd) {
    setSeenOpenAdd(openAdd);
    if (openAdd > 0) setAdding(true);
  }
  const [copying, setCopying] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [templateFor, setTemplateFor] = useState<MealType | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [undoIds, setUndoIds] = useState<string[]>([]);
  const [view, setView] = useState<"list" | "timeline">("list");
  // "Dodaj godzinę" on the timeline: the meal whose inline field is open, and where focus goes when it closes. After a
  // save the row remounts in its time block, so focus waits until the meal has left "Bez godziny".
  const [timing, setTiming] = useState<string | null>(null);
  const focusAfter = useRef<{ elementId: string; mealId: string; saved: boolean } | null>(null);

  // One write at a time (double taps are ignored); a failed write shows an error and refreshes nothing.
  const { busy, error: saveFailed, run } = useSave();

  async function undoCopy() {
    await run(async () => {
      await repos.nutrition.removeMeals(undoIds);
      setUndoIds([]);
      setStatus(null);
      onSaved();
    });
  }

  async function addLast(item: LastMeal, when: string) {
    await run(async () => {
      // Added for today = eaten now; for another day the copy keeps the hour it had (#2239, #2208).
      setUndoIds(await repos.nutrition.copyMealsTracked(item.fromDay, data.day, { fromType: item.type, eatenAt: eatenNowIso(data.day) }));
      setStatus(t("nutrition.meals.lastAdded", { meal: t(`nutrition.meals.types.${item.type}`), when }));
      onSaved();
    });
  }

  async function addTemplate(tpl: MealTemplate) {
    await run(async () => {
      const ids = await repos.nutrition.applyTemplateTracked(tpl.id, data.day, null, 1, eatenNowIso(data.day));
      if (ids.length === 0) return;
      setUndoIds(ids);
      setStatus(t("nutrition.add.templateAdded", { name: tpl.name }));
      onSaved();
    });
  }

  // Pory już zapisane tego dnia nie są podpowiadane; najwyżej cztery, w kolejności pór dnia.
  const lastMeals = data.lastMeals.filter((l) => !model.groups.some((g) => g.type === l.type)).slice(0, 4);

  async function copyYesterday() {
    await run(async () => {
      const ids = await repos.nutrition.copyMealsTracked(addDays(data.day, -1), data.day);
      setUndoIds(ids);
      setStatus(ids.length > 0 ? tp("nutrition.meals.copied", ids.length) : t("nutrition.meals.copyNothing"));
      onSaved();
    });
  }

  /** One meal line (edit form while editing); `typeLabel` is shown on the timeline, where meals are not grouped by type. */
  function mealRow(m: Meal, typeLabel?: string, untimed = false) {
    if (editing === m.id) {
      return (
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
      );
    }
    if (untimed && timing === m.id) {
      return (
        <li key={m.id} className="border-b border-line py-2 last:border-b-0">
          <MealTimeQuickForm
            meal={m}
            repos={repos}
            onCancel={() => {
              focusAfter.current = { elementId: `meal-add-time-${m.id}`, mealId: m.id, saved: false };
              setTiming(null);
            }}
            onSaved={(time) => {
              focusAfter.current = { elementId: `meal-edit-${m.id}`, mealId: m.id, saved: true };
              setTiming(null);
              setUndoIds([]);
              setStatus(t("nutrition.meals.timeline.timeAdded", { name: m.name, time }));
              onSaved();
            }}
          />
        </li>
      );
    }
    return (
      <li key={m.id} className="flex items-center gap-1 border-b border-line py-2 last:border-b-0">
        <div className="flex min-w-0 flex-1 flex-col">
          <span className="break-words text-md text-ink">{typeLabel ? m.name : mealRowTitle(m)}</span>
          <span className="font-numeric text-sm text-muted">
            {[typeLabel, amount(m), t("nutrition.macroLine", { protein: fmt(m.protein_g ?? 0), carbs: fmt(m.carbs_g ?? 0), fat: fmt(m.fat_g ?? 0) })]
              .filter(Boolean)
              .join(" · ")}
          </span>
          {untimed ? (
            <SmallButton
              id={`meal-add-time-${m.id}`}
              onClick={() => setTiming(m.id)}
              aria-label={t("nutrition.meals.timeline.addTimeFor", { name: m.name })}
              className="-ml-2 self-start"
            >
              {t("nutrition.meals.timeline.addTime")}
            </SmallButton>
          ) : null}
        </div>
        <Kcal value={fmt(m.kcal ?? 0, 0)} className="px-1 text-md font-semibold text-ink" />
        <SmallButton id={`meal-edit-${m.id}`} onClick={() => setEditing(m.id)} aria-label={t("nutrition.meals.edit", { name: m.name })}>
          <EditIcon />
        </SmallButton>
        <SmallButton disabled={busy} onClick={() => onRemove(m.id)} aria-label={t("nutrition.removeItem", { name: m.name })}>
          <RemoveIcon />
        </SmallButton>
      </li>
    );
  }

  // Timeline: every meal of the day in type order (so untimed ones keep it), then grouped by time eaten.
  const timeline = useMemo(() => mealTimeline(model.groups.flatMap((g) => g.meals)), [model.groups]);
  const items = useMemo(() => trainingTimeline(data.day, timeline, model.training.windows), [data.day, timeline, model.training.windows]);
  const typeLabelOf = (m: Meal) => t(`nutrition.meals.types.${m.meal_type}`);
  useEffect(() => {
    const target = focusAfter.current;
    if (!target || (target.saved && timeline.untimed.some((m) => m.id === target.mealId))) return;
    const element = document.getElementById(target.elementId);
    if (!element) return;
    focusAfter.current = null;
    element.focus();
  }, [timing, timeline]);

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

      {model.groups.length > 0 ? (
        <Segmented
          label={t("nutrition.meals.view.label")}
          hideLabel
          value={view}
          onChange={setView}
          options={[
            { value: "list", label: t("nutrition.meals.view.list") },
            { value: "timeline", label: t("nutrition.meals.view.timeline") },
          ]}
        />
      ) : null}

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

      {adding ? <AddMealForm focusRequest={openAdd} data={data} repos={repos} remaining={remainingOf(model)} onClose={() => setAdding(false)} onSaved={onSaved} /> : null}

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

      {saveFailed ? <Notice tone="bad">{t("common.saveError")}</Notice> : null}
      {notRemoved.length > 0 ? <Notice tone="bad">{t("nutrition.meals.notRemoved", { name: notRemoved.join(", ") })}</Notice> : null}

      {removed ? (
        <p role="status" className="flex flex-wrap items-center gap-3 text-md text-ink">
          {t("nutrition.meals.removed", { name: removed.name })}
          <Button variant="ghost" onClick={() => onUndoRemove(removed.id)}>
            {t("nutrition.meals.undo")}
          </Button>
        </p>
      ) : null}

      {model.groups.length === 0 ? (
        <EmptyState
          icon="nutrition"
          text={t("nutrition.meals.empty")}
          action={
            <Button variant="secondary" disabled={busy} onClick={() => void copyYesterday()}>
              {t("nutrition.meals.copyFromYesterday")}
            </Button>
          }
        />
      ) : view === "timeline" ? (
        <div className="flex flex-col gap-4">
          {items.map((item) => {
            if (item.kind === "session") return <TimelineSession key={`session-${item.window.startMin}`} window={item.window} timed={timeline.blocks.length > 0} />;
            const b = item.block;
            return (
              <section key={b.minutes} aria-label={t("nutrition.meals.timeline.blockLabel", { time: b.time })} className="flex flex-col">
                {b.gapBeforeMinutes !== null ? (
                  <p className={`pb-2 text-sm ${b.longGapBefore ? "font-medium text-ink" : "text-muted"}`}>
                    {t(item.sessionBefore ? "nutrition.meals.timeline.gapMeals" : "nutrition.meals.timeline.gap", { duration: durationLabel(b.gapBeforeMinutes * 60) })}
                  </p>
                ) : null}
                <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-line pb-1">
                  <h3 className="font-numeric text-md font-semibold text-ink">
                    {b.time}
                    {item.afterTraining ? <span className="pl-2 font-sans text-sm font-normal text-muted">{t("nutrition.meals.timeline.afterTraining")}</span> : null}
                  </h3>
                  <Kcal value={fmt(b.totals.kcal, 0)} className="text-md text-muted" />
                </div>
                <p className="font-numeric pt-1 text-sm text-muted">
                  {t("nutrition.macroLine", { protein: fmt(b.totals.proteinG), carbs: fmt(b.totals.carbsG), fat: fmt(b.totals.fatG) })}
                </p>
                <ul className="flex flex-col">{b.meals.map((m) => mealRow(m, typeLabelOf(m)))}</ul>
              </section>
            );
          })}
          {timeline.untimed.length > 0 ? (
            <section aria-label={t("nutrition.meals.timeline.untimed")} className="flex flex-col">
              <h3 className="border-b border-line pb-1 text-md font-semibold text-ink">{t("nutrition.meals.timeline.untimed")}</h3>
              <ul className="flex flex-col">{timeline.untimed.map((m) => mealRow(m, typeLabelOf(m), true))}</ul>
            </section>
          ) : null}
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
                  </div>
                  <Kcal value={fmt(g.totals.kcal, 0)} className="text-md text-muted" />
                </div>
                {reasons ? <p className="pt-1 text-sm text-muted">{reasons}</p> : null}
                <ul className="flex flex-col">
                  {g.meals.map((m) => mealRow(m))}
                </ul>
                {templateFor === g.type ? (
                  <TemplateForm
                    group={g}
                    repos={repos}
                    onDone={(message) => {
                      setTemplateFor(null);
                      if (message) {
                        setStatus(message);
                        setUndoIds([]); // "Cofnij" next to this message must not remove an earlier copy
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
      {!adding ? <QuickTemplates templates={data.templates} onAdd={(tpl) => void addTemplate(tpl)} /> : null}
    </Card>
  );
}
