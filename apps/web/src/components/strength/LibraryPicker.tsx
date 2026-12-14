"use client";

import { useId, useState } from "react";
import { suggestExercises } from "@wydolni/core/strength-catalog";
import { findLibraryEntry, suggestFromLibrary, type LibraryEntry } from "@wydolni/core/strength-library";
import { t } from "@wydolni/ui-tokens/i18n";
import { Button } from "@/components/ui/Button";
import { CARD_SURFACE } from "@/components/ui/Card";
import { controlClass } from "@/components/ui/control";

/** One exercise picked for a session: name, catalog link and video (from the own library when it has one). */
export interface PickedExercise {
  id: string;
  name: string;
  catalogKey: string | null;
  videoUrl: string;
  detail: string;
}

const SEARCH_LIMIT = 40;

/** Library entries grouped in their order of appearance (no group → the shared "no group" heading). */
function groupsOf(entries: readonly PickedExercise[]): Array<[string, PickedExercise[]]> {
  const groups = new Map<string, PickedExercise[]>();
  for (const e of entries) {
    const key = e.detail.trim() || t("strength.library.noGroup");
    groups.set(key, [...(groups.get(key) ?? []), e]);
  }
  return [...groups];
}

const fromLibrary = (e: LibraryEntry): PickedExercise => ({
  id: `lib:${e.id}`, name: e.name, catalogKey: e.catalogKey, videoUrl: e.videoUrl, detail: e.group,
});

/**
 * Pick several exercises at once (the own library first, then the app catalog while searching) and add them to a
 * session in the order they were ticked. Sets, reps and load are filled in the grid afterwards.
 */
export function LibraryPicker({
  label,
  library,
  onAdd,
  onClose,
}: {
  label: string;
  library: readonly LibraryEntry[];
  onAdd: (picked: PickedExercise[]) => void;
  onClose: () => void;
}) {
  const searchId = useId();
  const titleId = useId();
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState<PickedExercise[]>([]);
  const q = query.trim();

  const own = (q === "" ? library : suggestFromLibrary(q, library, SEARCH_LIMIT)).map(fromLibrary);
  const ownKeys = new Set(own.map((e) => e.catalogKey).filter(Boolean));
  const catalog: PickedExercise[] =
    q === ""
      ? []
      : suggestExercises(q, SEARCH_LIMIT)
          .filter((e) => !ownKeys.has(e.key))
          .map((e) => ({
            id: `cat:${e.key}`, name: e.namePl, catalogKey: e.key,
            videoUrl: findLibraryEntry(library, e.namePl, e.key)?.videoUrl ?? "", detail: e.nameEn,
          }));

  const isPicked = (id: string) => picked.some((p) => p.id === id);
  const toggle = (e: PickedExercise, on: boolean) =>
    setPicked((list) => (on ? (list.some((p) => p.id === e.id) ? list : [...list, e]) : list.filter((p) => p.id !== e.id)));

  const row = (e: PickedExercise, showDetail: boolean) => (
    <li key={e.id}>
      <label className="flex min-h-11 items-center gap-3 border-t border-line py-1">
        <input type="checkbox" className="size-5 shrink-0" checked={isPicked(e.id)} onChange={(ev) => toggle(e, ev.target.checked)} />
        <span className="flex min-w-0 flex-col">
          <span className="text-md text-ink">{e.name}</span>
          {(showDetail && e.detail !== "") || e.videoUrl !== "" ? (
            <span className="text-sm text-muted">
              {[showDetail ? e.detail : "", e.videoUrl !== "" ? t("strength.picker.video") : ""].filter(Boolean).join(" · ")}
            </span>
          ) : null}
        </span>
      </label>
    </li>
  );

  return (
    <section aria-labelledby={titleId} className={`${CARD_SURFACE} mt-3 flex flex-col gap-3 p-3`}>
      <h3 id={titleId} className="text-md font-semibold text-ink">{t("strength.picker.title", { label })}</h3>
      <div className="flex flex-col gap-1">
        <label htmlFor={searchId} className="text-sm font-medium text-ink">{t("strength.picker.searchLabel")}</label>
        <input
          id={searchId}
          type="search"
          enterKeyHint="search"
          value={query}
          autoComplete="off"
          spellCheck={false}
          placeholder={t("strength.picker.searchPlaceholder")}
          onChange={(e) => setQuery(e.target.value)}
          className={controlClass({ className: "w-full" })}
        />
      </div>

      <div className="flex max-h-[60vh] flex-col gap-3 overflow-y-auto">
        {library.length === 0 && q === "" ? <p className="text-sm text-muted">{t("strength.picker.emptyLibrary")}</p> : null}
        {own.length > 0 ? (
          q === "" ? (
            groupsOf(own).map(([group, items]) => (
              <details key={group} className="rounded-control border border-line px-3">
                <summary className="flex min-h-11 cursor-pointer items-center text-md font-medium text-ink">{group} · {items.length}</summary>
                <ul className="pb-2">{items.map((e) => row(e, false))}</ul>
              </details>
            ))
          ) : (
            <div>
              <h4 className="text-sm font-semibold text-muted">{t("strength.picker.fromLibrary")}</h4>
              <ul>{own.map((e) => row(e, true))}</ul>
            </div>
          )
        ) : null}
        {catalog.length > 0 ? (
          <div>
            <h4 className="text-sm font-semibold text-muted">{t("strength.picker.fromCatalog")}</h4>
            <ul>{catalog.map((e) => row(e, true))}</ul>
          </div>
        ) : null}
        {q !== "" && own.length === 0 && catalog.length === 0 ? (
          <p className="text-sm text-muted">{t("strength.picker.noResults", { query: q })}</p>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center gap-2 border-t border-line pt-3">
        <p role="status" className="text-sm text-ink">{t("strength.picker.selected", { count: picked.length })}</p>
        <span className="flex-1" />
        <Button variant="ghost" size="sm" onClick={onClose}>{t("strength.picker.close")}</Button>
        <Button size="sm" disabled={picked.length === 0} onClick={() => onAdd(picked)}>{t("strength.picker.add")}</Button>
      </div>
    </section>
  );
}
