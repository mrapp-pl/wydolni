"use client";

import { useState } from "react";
import type { StrengthBlock } from "@wydolni/core/strength-blocks";
import { t } from "@wydolni/ui-tokens/i18n";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";

/** Per-training controls for reusable blocks: save the selected rows, insert a saved block at a chosen place. */
export function StrengthBlocks({
  selectedCount, rowCount, blocks, onSave, onInsert, onRemove,
}: {
  selectedCount: number;
  rowCount: number;
  blocks: readonly StrengthBlock[];
  onSave: (name: string) => string | null;
  onInsert: (block: StrengthBlock, index: number) => void;
  onRemove: (block: StrengthBlock) => void;
}) {
  const [naming, setNaming] = useState(false);
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [picking, setPicking] = useState(false);
  const [index, setIndex] = useState(rowCount);
  const place = Math.min(index, rowCount);

  function save() {
    const problem = onSave(name);
    if (problem !== null) return setError(problem);
    setNaming(false);
    setName("");
    setError("");
  }

  return (
    <div className="mt-2 flex flex-col gap-2">
      <div className="flex flex-wrap gap-2">
        {selectedCount > 0 ? (
          <Button variant="secondary" size="sm" aria-expanded={naming} onClick={() => setNaming((v) => !v)}>
            {t("strength.coach.blockSave", { count: selectedCount })}
          </Button>
        ) : null}
        <Button variant="secondary" size="sm" aria-expanded={picking} onClick={() => { setIndex(rowCount); setPicking((v) => !v); }}>
          {t("strength.coach.blockInsert")}
        </Button>
      </div>
      {naming ? (
        <form className="flex flex-col gap-2 sm:flex-row sm:items-end" onSubmit={(e) => { e.preventDefault(); save(); }}>
          <Field className="sm:flex-1" label={t("strength.coach.blockName")} value={name} maxLength={60} onChange={(e) => setName(e.target.value)} />
          <Button type="submit">{t("strength.coach.blockSaveConfirm")}</Button>
        </form>
      ) : null}
      {error !== "" ? <p role="alert" className="text-sm text-bad">{error}</p> : null}
      {picking ? (
        <div role="group" aria-label={t("strength.coach.blockPickerTitle")} className="flex flex-col gap-2 rounded-lg border border-line p-3">
          <p className="text-sm font-medium text-ink">{t("strength.coach.blockPickerTitle")}</p>
          {blocks.length === 0 ? (
            <p className="text-sm text-muted">{t("strength.coach.blockNone")}</p>
          ) : (
            <>
              <label className="flex flex-col gap-0.5 text-sm font-medium text-muted">
                {t("strength.coach.blockPlace")}
                <select
                  value={place}
                  onChange={(e) => setIndex(Number(e.target.value))}
                  className="min-h-11 rounded-control border border-line-strong bg-surface px-2 text-md text-ink"
                >
                  <option value={rowCount}>{t("strength.coach.blockAtEnd")}</option>
                  <option value={0}>{t("strength.coach.blockAtStart")}</option>
                  {Array.from({ length: Math.max(rowCount - 1, 0) }, (_, i) => i + 1).map((n) => (
                    <option key={n} value={n}>{t("strength.coach.blockAfter", { n })}</option>
                  ))}
                </select>
              </label>
              <ul className="flex flex-col gap-2">
                {blocks.map((b) => (
                  <li key={b.id} className="flex flex-wrap items-center gap-2">
                    <Button size="sm" className="min-h-11" onClick={() => { onInsert(b, place); setPicking(false); }}>
                      {t("strength.coach.blockInsertAction", { name: b.name, count: b.rows.length })}
                    </Button>
                    <Button size="sm" variant="ghost" className="min-h-11" onClick={() => onRemove(b)}>
                      {t("strength.coach.blockRemove", { name: b.name })}
                    </Button>
                  </li>
                ))}
              </ul>
            </>
          )}
          <p className="text-sm text-muted">{t("strength.coach.blockDeviceNote")}</p>
        </div>
      ) : null}
    </div>
  );
}
