"use client";

import { useState } from "react";
import { formatAccessoryLine } from "@wydolni/core/strength-accessory";
import { t } from "@wydolni/ui-tokens/i18n";
import type { LoadedSession } from "@wydolni/data/strength";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Field } from "@/components/ui/Field";
import { SectionTitle } from "@/components/ui/SectionTitle";
import type { EditorSource } from "./editorSource";

/** Coach side: the loose accessory/mobility list of one week (add as one typed line, reorder, remove). */
export function AccessoryBlock({ repo, programId, week, block, reload }: { repo: EditorSource; programId: string; week: number; block: LoadedSession | null; reload: () => void }) {
  const [line, setLine] = useState("");
  const [denied, setDenied] = useState(false);
  const items = block?.items ?? [];

  /** A refused write (read-only or revoked link) shows a message instead of throwing. */
  async function go(action: () => Promise<unknown>) {
    try {
      await action();
      setDenied(false);
    } catch {
      setDenied(true);
    }
    reload();
  }

  async function add() {
    if (line.trim() === "") return;
    await go(() => repo.addAccessory(programId, week, line));
    setLine("");
  }
  async function move(id: string, delta: -1 | 1) {
    if (block === null) return;
    const ids = items.map((i) => i.prescription.id);
    const at = ids.indexOf(id);
    const to = at + delta;
    if (at < 0 || to < 0 || to >= ids.length) return;
    [ids[at], ids[to]] = [ids[to]!, ids[at]!];
    await go(() => repo.reorder(block.session.id, ids));
  }
  async function remove(id: string) {
    await go(() => repo.removePrescription(id));
  }

  return (
    <Card>
      <SectionTitle note={t("strength.coach.accessoryHint")}>{t("strength.coach.accessoryTitle")}</SectionTitle>
      {denied ? <p role="alert" className="mt-2 text-sm text-bad">{t("strength.coach.saveDenied")}</p> : null}
      {items.length === 0 ? <p className="mt-2 text-sm text-muted">{t("strength.coach.accessoryEmpty")}</p> : null}
      <ul className="mt-2 flex flex-col gap-2">
        {items.map(({ prescription: rx }, i) => {
          const text = formatAccessoryLine({ exercise: rx.exercise, sets: rx.sets, repsText: rx.repsText, note: rx.coachComment });
          return (
            <li key={rx.id} className="flex flex-wrap items-center gap-2">
              <span className="min-w-0 flex-1 text-md text-ink">{text}</span>
              <Button size="sm" variant="ghost" disabled={i === 0} aria-label={t("strength.coach.accessoryUp", { name: rx.exercise })} onClick={() => void move(rx.id, -1)}>↑</Button>
              <Button size="sm" variant="ghost" disabled={i === items.length - 1} aria-label={t("strength.coach.accessoryDown", { name: rx.exercise })} onClick={() => void move(rx.id, 1)}>↓</Button>
              <Button size="sm" variant="ghost" aria-label={t("strength.coach.accessoryRemove", { name: rx.exercise })} onClick={() => void remove(rx.id)}>✕</Button>
            </li>
          );
        })}
      </ul>
      <form className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-end" onSubmit={(e) => { e.preventDefault(); void add(); }}>
        <Field className="sm:flex-1" label={t("strength.coach.accessoryLabel")} value={line} onChange={(e) => setLine(e.target.value)} />
        <Button type="submit" variant="secondary" disabled={line.trim() === ""}>{t("strength.coach.accessoryAdd")}</Button>
      </form>
    </Card>
  );
}
