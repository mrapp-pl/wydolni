"use client";

import { TEXTAREA_CLASS } from "@/components/ui/layout";
import { useEffect, useId, useRef, useState, type ClipboardEvent, type KeyboardEvent } from "react";
import { candidateLabel, MEAL_LIMITS, type MealCandidate, type MealResponse } from "@wydolni/assistant/meal";
import { genericFood, GENERIC_FOODS_SOURCE } from "@wydolni/core/generic-foods";
import { estimateRange } from "@wydolni/core/progress";
import { splitPlate } from "@wydolni/core/plate-split";
import { scaleFood, sumNutrients, type Nutrients } from "@wydolni/core/meals";
import type { Food, MealType } from "@wydolni/data/nutrition";
import { foodEntry, genericToFoodInput, offToFoodInput } from "@wydolni/data/nutrition-day";
import { t, tp } from "@wydolni/ui-tokens/i18n";
import { Button } from "@/components/ui/Button";
import { ExternalLink } from "@/components/ui/ExternalLink";
import { Icon } from "@/components/ui/Icon";
import { prepareImage, recognizeMeal, type ClientError } from "@/lib/ai-client";
import { setAiBudget } from "@/lib/ai-status";
import { checkNumber, fmt } from "./format";
import type { DayData, Repos } from "./model";
import { OffAttribution } from "./OffSearch";
import { RemoveThumbButton } from "./ui";
import { Notice } from "@/components/ui/Notice";
import { RangeValue } from "@/components/ui/RangeValue";

// Posiłek z opisu albo zdjęcia (tylko właściciel, gdy asystent AI jest włączony). Model rozpoznaje produkty
// i szacuje gramy, wybiera produkt z listy kandydatów (własne produkty, produkty podstawowe USDA, Open Food Facts);
// kalorie liczy tu
// @wydolni/core z wartości na 100 g wybranego produktu. Nic nie trafia do dziennika bez zatwierdzenia.

type Photo = { mediaType: "image/jpeg" | "image/png" | "image/webp"; data: string; previewUrl: string };
type Row = { include: boolean; option: number; gramsText: string };
type Props = { data: DayData; repos: Repos; mealType: MealType; onSaved: () => void };

function nutrientsOf(candidate: MealCandidate, grams: number, own: ReadonlyMap<string, Food>): Nutrients | null {
  if (candidate.kind === "off") {
    const f = candidate.food;
    return scaleFood({ kcal: f.kcal, proteinG: f.proteinG, carbsG: f.carbsG, fatG: f.fatG }, grams);
  }
  if (candidate.kind === "generic") {
    const g = genericFood(candidate.code);
    return g ? scaleFood(g, grams) : null;
  }
  const food = own.get(candidate.foodId);
  return food
    ? scaleFood({ kcal: food.kcal_per_100g, proteinG: food.protein_g_per_100g, carbsG: food.carbs_g_per_100g, fatG: food.fat_g_per_100g }, grams)
    : null;
}

export function AiMealPanel({ data, repos, mealType, onSaved }: Props) {
  const descriptionId = useId();
  const [description, setDescription] = useState("");
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ClientError | "photo" | "photosLimit" | null>(null);
  const [result, setResult] = useState<MealResponse | null>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [plateText, setPlateText] = useState("");
  const [tareText, setTareText] = useState("");
  const [plateNote, setPlateNote] = useState<{ tone: "ok" | "warn"; text: string } | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => () => abortRef.current?.abort(), []);

  const own = new Map(data.foods.map((food) => [food.id, food]));

  async function addPhotos(files: Iterable<Blob>) {
    const list = [...files].filter((file) => file.type.startsWith("image/"));
    if (list.length === 0) return;
    if (photos.length + list.length > MEAL_LIMITS.images) {
      setError("photosLimit");
      return;
    }
    const prepared = await Promise.all(list.map((file) => prepareImage(file)));
    const ok = prepared.filter((photo): photo is NonNullable<typeof photo> => photo !== null);
    setError(ok.length < prepared.length ? "photo" : null);
    if (ok.length) setPhotos((current) => [...current, ...ok]);
  }

  async function recognize() {
    if (busy || (!description.trim() && photos.length === 0)) return;
    const controller = new AbortController();
    abortRef.current = controller;
    setBusy(true);
    setError(null);
    setStatus(null);
    // Najpierw ostatnio jedzone — przy bardzo długiej liście własnych produktów one zostają na pewno.
    const recentIds = new Set(data.recent.map((food) => food.id));
    const ownFoods = [...data.recent, ...data.foods.filter((food) => !recentIds.has(food.id))]
      .slice(0, MEAL_LIMITS.ownFoods)
      .map((food) => ({ id: food.id, name: food.name.slice(0, 200), brand: food.brand?.slice(0, 200) ?? null }));
    const response = await recognizeMeal(
      {
        requestKey: crypto.randomUUID(),
        description: description.trim().slice(0, MEAL_LIMITS.descriptionChars),
        images: photos.map(({ mediaType, data: base64 }) => ({ mediaType, data: base64 })),
        ownFoods,
      },
      controller.signal,
    );
    setBusy(false);
    if (controller.signal.aborted) return;
    if (!response.ok) {
      setError(response.code);
      return;
    }
    setAiBudget(response.value.budget);
    setResult(response.value);
    setRows(
      response.value.proposal.items.map((item) => {
        const option = item.pick ? item.options.findIndex((candidate) => JSON.stringify(candidate) === JSON.stringify(item.pick)) : -1;
        return { include: option >= 0, option, gramsText: String(item.grams) };
      }),
    );
  }

  // Waga talerza: kod dzieli jedną zważoną wartość na zaznaczone produkty wg proporcji z rozpoznania.
  function applyPlate() {
    const total = checkNumber(plateText, 1, 5000, true).value;
    const tare = tareText.trim() ? (checkNumber(tareText, 0, 5000, true).value ?? 0) : 0;
    const picked = (result?.proposal.items ?? []).map((item, i) => ({ item, i })).filter(({ i }) => rows[i]?.include);
    if (!total || picked.length === 0) {
      setPlateNote({ tone: "warn", text: t("nutrition.ai.plate.invalid") });
      return;
    }
    const split = splitPlate(total, picked.map(({ item, i }) => ({ foodId: String(i), proportion: item.grams })), { tareGrams: tare });
    if (split.warning) {
      setPlateNote({ tone: "warn", text: t("nutrition.ai.plate.invalid") });
      return;
    }
    const byIndex = new Map(split.items.map((part) => [Number(part.foodId), part.grams]));
    setRows((current) => current.map((r, j) => (byIndex.has(j) ? { ...r, gramsText: String(byIndex.get(j)) } : r)));
    setPlateNote({ tone: "ok", text: tp("nutrition.ai.plate.applied", picked.length, { grams: split.netGrams, count: picked.length }) });
  }

  function reset() {
    setPlateText("");
    setTareText("");
    setPlateNote(null);
    for (const photo of photos) URL.revokeObjectURL(photo.previewUrl);
    setPhotos([]);
    setDescription("");
    setResult(null);
    setRows([]);
    setError(null);
  }

  const items = result?.proposal.items ?? [];
  const computed = items.map((item, i) => {
    const row = rows[i];
    const candidate = row && row.option >= 0 ? (item.options[row.option] ?? null) : null;
    const grams = row ? checkNumber(row.gramsText, MEAL_LIMITS.minGrams, MEAL_LIMITS.maxGrams, true) : null;
    const nutrients = candidate && grams?.value ? nutrientsOf(candidate, grams.value, own) : null;
    return { candidate, grams, nutrients, confidence: item.confidence, ready: Boolean(row?.include && candidate && nutrients) };
  });
  const ready = computed.filter((c) => c.ready);
  const total = sumNutrients(ready.map((c) => c.nutrients!));
  const kcalRange = estimateRange(ready.map((c) => ({ value: c.nutrients!.kcal, confidence: c.confidence })));

  async function save() {
    if (saving || ready.length === 0) return;
    setSaving(true);
    let added = 0;
    try {
      for (const c of computed) {
        if (!c.ready || !c.candidate || !c.grams?.value) continue;
        const generic = c.candidate.kind === "generic" ? genericFood(c.candidate.code) : null;
        const food =
          c.candidate.kind === "own"
            ? own.get(c.candidate.foodId)
            : c.candidate.kind === "generic"
              ? generic && (await repos.nutrition.findOrAddFood(genericToFoodInput(generic)))
              : await repos.nutrition.addFood(offToFoodInput(c.candidate.food));
        if (!food) continue;
        const entry = foodEntry(food, c.grams.value, "g");
        if (!entry) continue;
        await repos.nutrition.addMeal({ day: data.day, meal_type: mealType, name: food.name, ...entry });
        added++;
      }
    } finally {
      setSaving(false);
    }
    reset();
    setStatus(tp("nutrition.ai.added", added));
    onSaved();
  }

  const errorText =
    error === null
      ? null
      : error === "photo"
        ? t("nutrition.ai.photoFailed")
        : error === "photosLimit"
          ? t("nutrition.ai.photosLimit", { max: MEAL_LIMITS.images })
          : t(`assistant.errors.${error}`);

  if (result) {
    const { proposal } = result;
    return (
      <div className="flex flex-col gap-3">
        <h3 className="text-md font-semibold text-ink">{t("nutrition.ai.result")}</h3>
        {proposal.question ? <Notice>{t("nutrition.ai.question", { text: proposal.question })}</Notice> : null}
        {proposal.notFood ? <Notice tone="warn">{t("nutrition.ai.notFood")}</Notice> : null}
        {!proposal.notFood && items.length === 0 ? <Notice tone="warn">{t("nutrition.ai.empty")}</Notice> : null}
        {result.offUnavailable ? <Notice tone="warn">{t("nutrition.ai.offUnavailable")}</Notice> : null}

        {items.length ? (
          <ul className="flex flex-col">
            {items.map((item, i) => {
              const row = rows[i]!;
              const c = computed[i]!;
              const update = (patch: Partial<Row>) => setRows((current) => current.map((r, j) => (j === i ? { ...r, ...patch } : r)));
              return (
                <li key={`${item.name}-${i}`} className="flex flex-col gap-2 border-b border-line py-3 last:border-b-0">
                  <div className="flex items-start gap-3">
                    <label className="-ml-2 flex size-10 shrink-0 items-center justify-center pointer-coarse:size-11">
                      <input
                        type="checkbox"
                        className="size-5 accent-[var(--color-accent)]"
                        checked={row.include}
                        disabled={!c.candidate}
                        onChange={(event) => update({ include: event.target.checked })}
                        aria-label={t("nutrition.ai.include", { name: item.name })}
                      />
                    </label>
                    <div className="flex min-w-0 flex-1 flex-col gap-1">
                      {item.options.length ? (
                        <select
                          value={row.option}
                          onChange={(event) => {
                            const option = Number(event.target.value);
                            update({ option, include: option >= 0 });
                          }}
                          aria-label={t("nutrition.ai.product", { name: item.name })}
                          className="min-h-10 w-full rounded-control border border-line bg-surface px-3 text-md text-ink focus-visible:border-accent focus-visible:outline-offset-0 pointer-coarse:min-h-11"
                        >
                          {item.options.map((candidate, j) => (
                            <option key={j} value={j}>
                              {candidateLabel(candidate)}
                              {candidate.kind === "off"
                                ? ` · ${fmt(candidate.food.kcal, 0)} kcal/100 g`
                                : candidate.kind === "generic"
                                  ? ` · ${t("nutrition.ai.genericTag")}`
                                  : ""}
                            </option>
                          ))}
                          <option value={-1}>{t("nutrition.ai.noMatch")}</option>
                        </select>
                      ) : (
                        <p className="text-md font-medium text-ink">{item.name}</p>
                      )}
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                        <span className="flex items-center gap-1">
                          <input
                            inputMode="numeric"
                            value={row.gramsText}
                            onChange={(event) => update({ gramsText: event.target.value })}
                            aria-label={t("nutrition.ai.grams", { name: item.name })}
                            aria-invalid={c.grams?.error ? true : undefined}
                            className={[
                              "min-h-10 w-20 rounded-control border bg-surface px-2 text-right font-numeric text-md text-ink focus-visible:border-accent focus-visible:outline-offset-0 pointer-coarse:min-h-11",
                              c.grams?.error ? "border-bad" : "border-line",
                            ].join(" ")}
                          />
                          <span className="text-sm text-muted">g</span>
                        </span>
                        <span className={["font-numeric text-md", c.ready ? "font-semibold text-ink" : "text-muted"].join(" ")}>
                          {c.nutrients ? `${fmt(c.nutrients.kcal, 0)} kcal` : "—"}
                        </span>
                      </div>
                      <p className="text-sm text-muted">
                        {t("nutrition.ai.recognizedAs", { name: item.name, portion: item.portion || `${item.grams} g` })} ·{" "}
                        {t(`nutrition.ai.confidence.${item.confidence}`)}
                      </p>
                      {!item.options.length ? <p className="text-sm text-muted">{t("nutrition.ai.noCandidates")}</p> : null}
                      {c.candidate?.kind === "off" ? <OffAttribution code={c.candidate.food.code} /> : null}
                      {c.candidate?.kind === "generic" ? (
                        <span className="text-sm text-muted">
                          <ExternalLink href={GENERIC_FOODS_SOURCE.url} className="underline hover:text-ink">
                            {t("nutrition.ai.genericSource")}
                          </ExternalLink>
                        </span>
                      ) : null}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        ) : null}

        {items.length > 1 ? (
          <div className="flex flex-col gap-2 rounded-control border border-line p-3">
            <p className="text-sm text-muted">{t("nutrition.ai.plate.hint")}</p>
            <div className="flex flex-wrap items-end gap-3">
              {([
                ["plate", plateText, setPlateText],
                ["tare", tareText, setTareText],
              ] as const).map(([key, value, set]) => (
                <label key={key} className="flex flex-col gap-1 text-sm font-medium text-ink">
                  {t(key === "plate" ? "nutrition.ai.plate.label" : "nutrition.ai.plate.tare")}
                  <input
                    inputMode="numeric"
                    value={value}
                    onChange={(event) => set(event.target.value)}
                    className="min-h-10 w-28 rounded-control border border-line bg-surface px-2 text-right font-numeric text-md text-ink focus-visible:border-accent focus-visible:outline-offset-0 pointer-coarse:min-h-11"
                  />
                </label>
              ))}
              <Button variant="secondary" onClick={applyPlate}>
                {t("nutrition.ai.plate.apply")}
              </Button>
            </div>
            {plateNote ? (
              <p role={plateNote.tone === "ok" ? "status" : "alert"} className={plateNote.tone === "ok" ? "text-sm text-ok" : "text-sm text-bad"}>
                {plateNote.text}
              </p>
            ) : null}
          </div>
        ) : null}
        <p className="text-sm text-muted">{t("nutrition.ai.estimateNote")}</p>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-col gap-1">
            {kcalRange ? (
              <RangeValue
                low={kcalRange.low}
                high={kcalRange.high}
                unit="kcal"
                size="card"
                source={t("nutrition.ai.totalSource")}
                confidence={t("nutrition.ai.totalConfidence", { level: t(`nutrition.ai.totalLevel.${kcalRange.confidence}`) })}
              />
            ) : (
              <p className="font-numeric text-md font-semibold text-ink">{t("nutrition.ai.total", { kcal: fmt(total.kcal, 0) })}</p>
            )}
            <p className="text-sm text-muted">
              {t("nutrition.macroLine", { protein: fmt(total.proteinG), carbs: fmt(total.carbsG), fat: fmt(total.fatG) })}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={reset} disabled={saving}>
              {t("nutrition.ai.again")}
            </Button>
            <Button onClick={() => void save()} disabled={saving || ready.length === 0}>
              {tp("nutrition.ai.add", ready.length)}
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <label htmlFor={descriptionId} className="text-sm font-medium text-ink">
        {t("nutrition.ai.description")}
      </label>
      <textarea
        id={descriptionId}
        rows={3}
        value={description}
        maxLength={MEAL_LIMITS.descriptionChars}
        disabled={busy}
        onChange={(event) => setDescription(event.target.value)}
        onPaste={(event: ClipboardEvent<HTMLTextAreaElement>) => {
          const files = [...event.clipboardData.files];
          if (files.some((file) => file.type.startsWith("image/"))) {
            event.preventDefault();
            void addPhotos(files);
          }
        }}
        onKeyDown={(event: KeyboardEvent<HTMLTextAreaElement>) => {
          if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
            event.preventDefault();
            void recognize();
          }
        }}
        placeholder={t("nutrition.ai.placeholder")}
        aria-describedby={`${descriptionId}-hint`}
        className={`min-h-20 resize-y ${TEXTAREA_CLASS} disabled:bg-zebra`}
      />
      <p id={`${descriptionId}-hint`} className="text-sm text-muted">
        {t("nutrition.ai.hint")}
      </p>

      {photos.length ? (
        <ul className="flex flex-wrap gap-2">
          {photos.map((photo, index) => (
            <li key={photo.previewUrl} className="relative">
              {/* eslint-disable-next-line @next/next/no-img-element -- podgląd lokalnego pliku (blob:), nie zasób strony */}
              <img src={photo.previewUrl} alt="" className="size-20 rounded-control border border-line object-cover" />
              <RemoveThumbButton
 label={t("nutrition.ai.removePhoto")}
 onClick={() => {
                  URL.revokeObjectURL(photo.previewUrl);
                  setPhotos((current) => current.filter((_, i) => i !== index));
                }}
 />
            </li>
          ))}
        </ul>
      ) : null}

      {errorText ? (
        <Notice tone="bad">
          {errorText}
        </Notice>
      ) : null}
      {status ? (
        <p role="status" className="text-md text-ok">
          {status}
        </p>
      ) : null}

      <div className="flex flex-wrap items-center gap-2">
        <input
          ref={fileRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          capture="environment"
          multiple
          hidden
          onChange={(event) => {
            void addPhotos(event.target.files ?? []);
            event.target.value = "";
          }}
        />
        <Button variant="secondary" onClick={() => fileRef.current?.click()} disabled={busy || photos.length >= MEAL_LIMITS.images}>
          <Icon name="image" size={18} />
          {t("nutrition.ai.photo")}
        </Button>
        {busy ? (
          <>
            <Button variant="secondary" onClick={() => abortRef.current?.abort()}>
              {t("nutrition.ai.stop")}
            </Button>
            <span role="status" className="text-sm text-muted">
              {t("nutrition.ai.recognizing")}
            </span>
          </>
        ) : (
          <Button onClick={() => void recognize()} disabled={!description.trim() && photos.length === 0}>
            {t("nutrition.ai.recognize")}
          </Button>
        )}
      </div>
    </div>
  );
}
