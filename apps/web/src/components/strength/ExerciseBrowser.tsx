"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { memo, useCallback, useDeferredValue, useEffect, useId, useMemo, useRef, useState } from "react";
import {
  BROWSE_EQUIPMENT,
  BROWSE_MUSCLES,
  NO_EXERCISE_FILTER,
  exerciseFilterQuery,
  filterExercises,
  readExerciseFilter,
  type ExerciseFilter,
} from "@wydolni/core/strength-browse";
import { STRENGTH_CATEGORIES, type StrengthExercise } from "@wydolni/core/strength-catalog";
import { t, tp } from "@wydolni/ui-tokens/i18n";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Icon } from "@/components/ui/Icon";
import { SEARCH_INPUT_CLASS } from "@/components/ui/layout";
import { Select } from "@/components/ui/Select";
import { equipmentLabel, muscleLabel } from "./exercise-labels";
import { StrengthModuleGate } from "./StrengthModuleHint";

/** Typing writes the address once per pause (browsers limit how often a page may change it). */
const URL_DELAY_MS = 200;

const currentQuery = () => exerciseFilterQuery(readExerciseFilter(new URLSearchParams(window.location.search)));

/**
 * The filter shown on screen, mirrored in the address: a reload, a shared address and Back from an exercise bring it
 * back. The field reacts at once; the address follows after a short pause or at once with `flush` (before leaving).
 */
function useExerciseFilter() {
  const urlQuery = exerciseFilterQuery(readExerciseFilter(useSearchParams()));
  const [filter, setFilter] = useState<ExerciseFilter>(() => readExerciseFilter(new URLSearchParams(urlQuery)));
  /** Addresses written here that the router has not reported back yet; they must not overwrite newer typing. */
  const written = useRef<string[]>([]);
  const query = exerciseFilterQuery(filter);

  useEffect(() => {
    const at = written.current.indexOf(urlQuery);
    if (at >= 0) {
      written.current.splice(0, at + 1);
      return;
    }
    // The address changed outside this screen (a link without filters, Back): follow it.
    setFilter((f) => (exerciseFilterQuery(f) === urlQuery ? f : readExerciseFilter(new URLSearchParams(urlQuery))));
  }, [urlQuery]);

  const write = useCallback((next: string) => {
    if (next === currentQuery()) return;
    written.current.push(next);
    window.history.replaceState(null, "", `${window.location.pathname}${next}`);
  }, []);
  useEffect(() => {
    const timer = window.setTimeout(() => write(query), URL_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [query, write]);

  return { filter, setFilter, query, flush: () => write(query) };
}

const ExerciseRows = memo(function ExerciseRows({ exercises, query }: { exercises: readonly StrengthExercise[]; query: string }) {
  return (
    <ul aria-label={t("strength.browse.results")} className="flex flex-col">
      {exercises.map((e) => (
        // Rows off screen are skipped by the browser until scrolled to; 448 of them stay quick on a phone.
        <li key={e.key} className="border-t border-line [contain-intrinsic-size:auto_4.25rem] [content-visibility:auto] first:border-t-0">
          <Link
            href={`/app/silownia/cwiczenia/${e.key}${query}`}
            prefetch={false}
            className="flex min-h-14 items-center justify-between gap-3 px-4 py-2.5 hover:bg-lane focus-visible:-outline-offset-2 pointer-coarse:active:bg-lane"
          >
            <span className="flex min-w-0 flex-col">
              <span className="text-md font-semibold text-ink">{e.namePl}</span>
              <span className="text-sm text-muted">{[muscleLabel(e), equipmentLabel(e)].filter(Boolean).join(" · ")}</span>
            </span>
            <Icon name="chevronRight" size={18} className="shrink-0 text-muted" />
          </Link>
        </li>
      ))}
    </ul>
  );
});

/** The app's exercise catalogue: search, three filters and the list; a row opens the exercise. */
export function ExerciseBrowser() {
  const searchId = useId();
  const searchRef = useRef<HTMLInputElement>(null);
  const { filter, setFilter, query, flush } = useExerciseFilter();
  const shownFilter = useDeferredValue(filter);
  const shown = useMemo(() => filterExercises(shownFilter), [shownFilter]);
  const shownQuery = useDeferredValue(query);
  const set = (patch: Partial<ExerciseFilter>) => setFilter((f) => ({ ...f, ...patch }));
  /** The button disappears with the filters, so the focus goes to the search field instead of being lost. */
  const clear = () => {
    setFilter(NO_EXERCISE_FILTER);
    searchRef.current?.focus();
  };
  const clearButton = <Button variant="secondary" size="sm" onClick={clear}>{t("strength.browse.clear")}</Button>;

  return (
    <StrengthModuleGate>
      <div role="search" className="flex flex-col gap-3">
        <div className="flex flex-col gap-1">
          <label htmlFor={searchId} className="text-sm font-medium text-ink">{t("strength.browse.search")}</label>
          <input
            ref={searchRef}
            id={searchId}
            type="search"
            enterKeyHint="search"
            autoComplete="off"
            spellCheck={false}
            maxLength={80}
            placeholder={t("strength.browse.searchPlaceholder")}
            value={filter.query}
            onChange={(e) => set({ query: e.target.value })}
            className={SEARCH_INPUT_CLASS}
          />
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <Select
            label={t("strength.browse.muscle")}
            value={filter.muscle ?? ""}
            onChange={(e) => set({ muscle: BROWSE_MUSCLES.find((m) => m === e.target.value) ?? null })}
          >
            <option value="">{t("strength.browse.all")}</option>
            {BROWSE_MUSCLES.map((m) => <option key={m} value={m}>{t(`strength.browse.muscles.${m}`)}</option>)}
          </Select>
          <Select
            label={t("strength.browse.equipment")}
            value={filter.equipment ?? ""}
            onChange={(e) => set({ equipment: BROWSE_EQUIPMENT.find((x) => x === e.target.value) ?? null })}
          >
            <option value="">{t("strength.browse.anyEquipment")}</option>
            {BROWSE_EQUIPMENT.map((x) => <option key={x} value={x}>{t(`strength.browse.equipments.${x}`)}</option>)}
          </Select>
          <Select
            className="col-span-2 sm:col-span-1"
            label={t("strength.browse.category")}
            value={filter.category ?? ""}
            onChange={(e) => set({ category: STRENGTH_CATEGORIES.find((c) => c === e.target.value) ?? null })}
          >
            <option value="">{t("strength.browse.all")}</option>
            {STRENGTH_CATEGORIES.map((c) => <option key={c} value={c}>{t(`strength.browse.categories.${c}`)}</option>)}
          </Select>
        </div>
      </div>
      <div className="flex min-h-11 items-center justify-between gap-3">
        <p role="status" className="text-md font-semibold text-ink tabular-nums">{tp("strength.browse.count", shown.length)}</p>
        {query !== "" && shown.length > 0 ? clearButton : null}
      </div>
      {shown.length > 0 ? (
        <Card flush onClickCapture={flush}>
          <ExerciseRows exercises={shown} query={shownQuery} />
        </Card>
      ) : (
        <Card>
          <EmptyState icon="search" text={t("strength.browse.empty")} action={clearButton} />
        </Card>
      )}
    </StrengthModuleGate>
  );
}
