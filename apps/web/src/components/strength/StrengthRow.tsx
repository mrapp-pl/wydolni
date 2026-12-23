"use client";

import { Fragment, useEffect, useRef, useState, type ClipboardEvent, type KeyboardEvent } from "react";
import { GRID_FIELDS, gridTarget, invalidFields, safeVideoUrl, setsToNumber, type GridField, type GridRow } from "@wydolni/core/strength-paste";
import type { StrengthPrescription } from "@wydolni/core/strength";
import { t } from "@wydolni/ui-tokens/i18n";
import { Button } from "@/components/ui/Button";
import { CARD_SURFACE } from "@/components/ui/Card";
import { controlClass } from "@/components/ui/control";

const FIELD_LABEL: Record<GridField, string> = {
  exercise: t("strength.coach.colExercise"),
  repsText: t("strength.coach.colReps"),
  sets: t("strength.coach.colSets"),
  rir: t("strength.coach.colRir"),
  tempo: t("strength.coach.colTempo"),
  restText: t("strength.coach.colRest"),
  loadText: t("strength.coach.colLoad"),
  coachComment: t("strength.coach.colComment"),
  videoUrl: t("strength.coach.colVideo"),
};

/** Columns in grid order with their width on a wide screen; on a phone every row is a card on a 12-column grid:
 *  exercise full width, reps/sets/RIR on one line, tempo/rest/load on the next; comment and video sit behind a disclosure. */
const COLUMNS: Array<{ field: GridField; className: string; numeric?: boolean }> = [
  { field: "exercise", className: "col-span-12 lg:w-52" },
  { field: "repsText", className: "col-span-4 lg:w-20", numeric: true },
  { field: "sets", className: "col-span-4 lg:w-14", numeric: true },
  { field: "rir", className: "col-span-4 lg:w-16", numeric: true },
  { field: "tempo", className: "col-span-3 lg:w-20", numeric: true },
  { field: "restText", className: "col-span-5 lg:w-28", numeric: true },
  { field: "loadText", className: "col-span-4 lg:w-24", numeric: true },
  { field: "coachComment", className: "col-span-12 lg:min-w-40 lg:flex-1" },
  { field: "videoUrl", className: "col-span-12 lg:w-44" },
];

export type RowPatch = {
  exercise?: string;
  catalog_key?: string | null;
  reps_text?: string;
  sets?: number | null;
  rir?: string;
  tempo?: string;
  rest_text?: string;
  load_text?: string;
  coach_comment?: string;
  video_url?: string;
  optional?: boolean;
};

function toGridRow(rx: StrengthPrescription): GridRow {
  return {
    exercise: rx.exercise,
    repsText: rx.repsText,
    sets: rx.sets === null ? "" : String(rx.sets),
    rir: rx.rir,
    tempo: rx.tempo,
    restText: rx.restText,
    loadText: rx.loadText,
    coachComment: rx.coachComment,
    videoUrl: rx.videoUrl,
  };
}

function toPatch(field: GridField, value: string): RowPatch {
  switch (field) {
    case "exercise": return { exercise: value.trim() };
    case "repsText": return { reps_text: value.trim() };
    case "sets": return { sets: setsToNumber(value) };
    case "rir": return { rir: value.trim() };
    case "tempo": return { tempo: value.trim() };
    case "restText": return { rest_text: value.trim() };
    case "loadText": return { load_text: value.trim() };
    case "coachComment": return { coach_comment: value.trim() };
    case "videoUrl": return { video_url: value.trim() };
  }
}

/** One exercise suggestion: from the own library (with a video) or from the app catalog. */
export interface ExerciseSuggestion {
  name: string;
  catalogKey: string | null;
  videoUrl: string;
  detail: string;
}

export function StrengthRow({
  rx,
  index,
  last,
  suggest,
  onPatch,
  onPaste,
  onDuplicate,
  selected,
  onSelect,
  onMove,
  onRemove,
  focusKey = 0,
}: {
  rx: StrengthPrescription;
  index: number;
  last: boolean;
  suggest: (query: string) => ExerciseSuggestion[];
  onPatch: (id: string, patch: RowPatch) => void;
  onPaste: (id: string, text: string) => void;
  onDuplicate?: (id: string) => void;
  /** Selection for "save as a block"; the checkbox shows only when `onSelect` is given. */
  selected?: boolean;
  onSelect?: (id: string, selected: boolean) => void;
  onMove: (id: string, delta: -1 | 1) => void;
  onRemove: (id: string) => void;
  /** Non-zero on a row just added with the button: its name field takes the focus, so the coach types at once. */
  focusKey?: number;
}) {
  const [draft, setDraft] = useState<GridRow>(() => toGridRow(rx));
  const saved = toGridRow(rx);
  const rowRef = useRef<HTMLLIElement>(null);
  const exerciseRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (focusKey > 0) exerciseRef.current?.focus();
  }, [focusKey]);
  const [suggesting, setSuggesting] = useState(false);
  const [more, setMore] = useState(false);
  const hasMore = draft.coachComment.trim() !== "" || draft.videoUrl.trim() !== "";
  const signature = JSON.stringify(saved);
  // Stored text changed from outside (a paste, a reload, a video filled in from the library): show it in every cell
  // except the one the coach is typing in.
  useEffect(() => {
    const active = document.activeElement;
    const typing = active instanceof HTMLInputElement && rowRef.current?.contains(active) ? (active.dataset.field as GridField | undefined) : undefined;
    const next = JSON.parse(signature) as GridRow;
    setDraft((d) => (typing ? { ...next, [typing]: d[typing] } : next));
  }, [signature]);
  const query = draft.exercise.trim();
  const suggestions = suggesting && query.length >= 2 ? suggest(query).filter((s) => s.name !== query) : [];

  function pick(s: ExerciseSuggestion) {
    const video = draft.videoUrl.trim() === "" && s.videoUrl !== "" ? s.videoUrl : null;
    setDraft((d) => ({ ...d, exercise: s.name, videoUrl: video ?? d.videoUrl }));
    setSuggesting(false);
    onPatch(rx.id, { exercise: s.name, catalog_key: s.catalogKey, ...(video ? { video_url: video } : {}) });
    exerciseRef.current?.focus();
  }

  function onSuggestionKey(e: KeyboardEvent<HTMLButtonElement>) {
    const items = Array.from(listRef.current?.querySelectorAll("button") ?? []);
    const at = items.indexOf(e.currentTarget);
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const next = items[at + (e.key === "ArrowDown" ? 1 : -1)];
      if (next) next.focus();
      else exerciseRef.current?.focus();
    } else if (e.key === "Escape") {
      e.preventDefault();
      setSuggesting(false);
      exerciseRef.current?.focus();
    }
  }
  const bad = invalidFields(draft);
  const link = safeVideoUrl(draft.videoUrl);

  function commit(field: GridField) {
    if (draft[field].trim() === saved[field].trim()) return;
    onPatch(rx.id, toPatch(field, draft[field]));
  }

  // Enter / ↓ move down the same column like a spreadsheet (Shift+Enter / ↑ up), ←/→ at the cell edge to the next cell,
  // Alt+↑/↓ move the row; Tab is the browser's own.
  // In the exercise cell ↓ goes to the suggestions and Esc hides them.
  function onKey(e: KeyboardEvent<HTMLInputElement>, field: GridField) {
    if (field === "exercise" && suggestions.length > 0 && (e.key === "ArrowDown" || e.key === "Escape")) {
      e.preventDefault();
      if (e.key === "Escape") setSuggesting(false);
      else listRef.current?.querySelector("button")?.focus();
      return;
    }
    if (e.nativeEvent.isComposing) return;
    const input = e.currentTarget;
    // Alt+↑ / Alt+↓ moves the whole row; the focus stays in the same column.
    if (e.altKey && (e.key === "ArrowUp" || e.key === "ArrowDown")) {
      e.preventDefault();
      const delta = e.key === "ArrowUp" ? -1 : 1;
      if (delta === -1 ? index === 0 : last) return;
      onMove(rx.id, delta);
      requestAnimationFrame(() => {
        const rows = input.closest("[data-grid]")?.querySelectorAll("li");
        rows?.[index + delta]?.querySelector<HTMLInputElement>(`input[data-field="${field}"]`)?.focus();
      });
      return;
    }
    const key =
      e.key === "Enter" ? (e.shiftKey ? "ShiftEnter" : "Enter")
      : e.key === "ArrowUp" || e.key === "ArrowDown" || e.key === "ArrowLeft" || e.key === "ArrowRight" ? e.key
      : null;
    if (!key || e.ctrlKey || e.metaKey || e.altKey) return;
    // Left/right leave the cell only when the caret is already at its edge, so text can still be edited.
    if (key === "ArrowLeft" && (input.selectionStart !== 0 || input.selectionEnd !== 0)) return;
    if (key === "ArrowRight" && (input.selectionStart !== input.value.length || input.selectionEnd !== input.value.length)) return;
    const grid = input.closest("[data-grid]");
    if (!grid) return;
    e.preventDefault();
    const rows = Array.from(grid.querySelectorAll("li"));
    const to = gridTarget(key, { row: index, col: GRID_FIELDS.indexOf(field) }, rows.length);
    if (!to) return;
    rows[to.row]?.querySelector<HTMLInputElement>(`input[data-field="${GRID_FIELDS[to.col]}"]`)?.focus();
  }

  function paste(e: ClipboardEvent<HTMLInputElement>) {
    const text = e.clipboardData.getData("text");
    if (!/[\t\n]/.test(text)) return;
    e.preventDefault();
    e.currentTarget.blur(); // lets the row show the stored text once the paste is saved
    onPaste(rx.id, text);
  }

  const badNames = bad.map((f) => FIELD_LABEL[f]).join(t("strength.fields.unreadableSep"));

  return (
    <li
      ref={rowRef}
      onBlur={(e) => {
        if (!listRef.current?.contains(e.relatedTarget) && e.relatedTarget !== exerciseRef.current) setSuggesting(false);
      }}
      className={`grid grid-cols-12 items-end gap-2 ${CARD_SURFACE} p-3 lg:flex lg:flex-row lg:flex-wrap lg:items-end lg:rounded-none lg:border-0 lg:border-t lg:bg-transparent lg:px-0 lg:py-2`}>
      <span className="sr-only col-span-12">{t("strength.coach.rowOf", { n: index + 1 })}</span>
      {COLUMNS.map(({ field, className, numeric }) => {
        const isBad = bad.includes(field);
        const folded = field === "coachComment" || field === "videoUrl";
        return (
          <Fragment key={field}>
          {field === "coachComment" ? (
            <button
              type="button"
              aria-expanded={more}
              onClick={() => setMore((v) => !v)}
              className="col-span-12 flex min-h-11 items-center justify-between rounded-control border border-line-strong px-3 text-sm font-medium text-ink lg:hidden"
            >
              <span>{t("strength.coach.moreFields")}{hasMore && !more ? ` · ${t("strength.coach.moreFilled")}` : ""}</span>
              <span aria-hidden="true">{more ? "▴" : "▾"}</span>
            </button>
          ) : null}
          <div className={`relative flex flex-col ${className} ${folded && !more ? "max-lg:hidden" : ""}`}>
            <label className="flex flex-col gap-0.5">
              <span className={`text-sm font-medium text-muted ${index === 0 ? "" : "lg:sr-only"}`}>{FIELD_LABEL[field]}</span>
              <input
                ref={field === "exercise" ? exerciseRef : undefined}
                data-field={field}
                value={draft[field]}
                inputMode={field === "sets" ? "numeric" : undefined}
                spellCheck={false}
                autoComplete="off"
                aria-invalid={isBad || undefined}
                onChange={(e) => {
                  setDraft((d) => ({ ...d, [field]: e.target.value }));
                  if (field === "exercise") setSuggesting(true);
                }}
                onBlur={() => commit(field)}
                onKeyDown={(e) => onKey(e, field)}
                onPaste={field === "exercise" ? paste : undefined}
                className={controlClass({ error: isBad, className: `w-full ${numeric ? "font-numeric" : ""}` })}
              />
            </label>
            {field === "exercise" && suggestions.length > 0 ? (
              <div
                ref={listRef}
                role="group"
                aria-label={t("strength.coach.suggestions")}
                className={`${CARD_SURFACE} absolute inset-x-0 top-full z-20 mt-1 flex flex-col p-1 shadow-lg lg:right-auto lg:w-80`}
              >
                {suggestions.map((s) => (
                  <button
                    key={`${s.catalogKey ?? ""}:${s.name}`}
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => pick(s)}
                    onKeyDown={onSuggestionKey}
                    className="flex min-h-11 flex-col items-start justify-center rounded-control px-2 py-1 text-left hover:bg-lane focus-visible:bg-lane"
                  >
                    <span className="text-md text-ink">{s.name}</span>
                    {s.detail !== "" || s.videoUrl !== "" ? (
                      <span className="text-sm text-muted">
                        {[s.detail, s.videoUrl !== "" ? t("strength.coach.suggestionVideo") : ""].filter(Boolean).join(" · ")}
                      </span>
                    ) : null}
                  </button>
                ))}
              </div>
            ) : null}
          </div>
          </Fragment>
        );
      })}
      <div className="col-span-12 flex flex-wrap items-center gap-2 lg:w-full">
        <label className="flex min-h-10 items-center gap-2 text-sm text-ink pointer-coarse:min-h-11">
          <input
            type="checkbox"
            checked={rx.optional}
            onChange={(e) => onPatch(rx.id, { optional: e.target.checked })}
            className="size-5"
          />
          {t("strength.coach.optional")}
        </label>
        {onSelect ? (
          <label className="flex min-h-10 items-center gap-2 text-sm text-ink pointer-coarse:min-h-11">
            <input
              type="checkbox"
              checked={selected === true}
              onChange={(e) => onSelect(rx.id, e.target.checked)}
              className="size-5"
              data-select-row
            />
            {t("strength.coach.selectRow")}
          </label>
        ) : null}
        {link ? (
          <a href={link} target="_blank" rel="noopener noreferrer" className="text-sm font-medium text-accent underline">
            {t("strength.coach.watchVideo")}
          </a>
        ) : draft.videoUrl.trim() !== "" ? (
          <span className="text-sm text-muted">{t("strength.coach.videoNotLink")}</span>
        ) : null}
        <span className="flex-1" />
        <Button variant="ghost" size="sm" className="min-h-11 min-w-11" disabled={index === 0} onClick={() => onMove(rx.id, -1)} aria-label={t("strength.coach.moveUp")}>↑</Button>
        <Button variant="ghost" size="sm" className="min-h-11 min-w-11" disabled={last} onClick={() => onMove(rx.id, 1)} aria-label={t("strength.coach.moveDown")}>↓</Button>
        {onDuplicate ? <Button variant="ghost" size="sm" className="min-h-11" onClick={() => onDuplicate(rx.id)}>{t("strength.coach.duplicateRow")}</Button> : null}
        <Button variant="ghost" size="sm" className="min-h-11" onClick={() => onRemove(rx.id)}>{t("strength.coach.removeRow")}</Button>
      </div>
      {bad.length > 0 ? (
        <p role="status" className="col-span-12 w-full text-sm text-warn">{t("strength.coach.unreadable", { fields: badNames })}</p>
      ) : null}
    </li>
  );
}
