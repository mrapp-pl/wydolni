"use client";

import { useId, useState } from "react";
import { safeVideoUrl } from "@wydolni/core/strength-paste";
import { STRENGTH_EXERCISES } from "@wydolni/core/strength-catalog";
import { parseExerciseList, type LibraryEntry } from "@wydolni/core/strength-library";
import { t } from "@wydolni/ui-tokens/i18n";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Disclosure } from "@/components/ui/Disclosure";
import { controlClass } from "@/components/ui/control";
import { strengthRepo } from "./data";

/** Own exercise list with video links: pasted once (e.g. from the coach's spreadsheet), then suggested in the plan. */
export function ExerciseLibrary({ entries, onChanged }: { entries: readonly LibraryEntry[]; onChanged: () => void }) {
  const repo = strengthRepo();
  const inputId = useId();
  const helpId = useId();
  const [text, setText] = useState("");
  const [notice, setNotice] = useState("");
  const [clearing, setClearing] = useState(false);

  async function add() {
    const rows = parseExerciseList(text);
    if (rows.length === 0) {
      setNotice(t("strength.library.nothing"));
      return;
    }
    const { added, updated } = await repo.importLibrary(rows);
    setNotice(t("strength.library.imported", { added, updated }));
    setText("");
    onChanged();
  }

  const groups = new Map<string, LibraryEntry[]>();
  for (const e of entries) {
    const key = e.group.trim() || t("strength.library.noGroup");
    groups.set(key, [...(groups.get(key) ?? []), e]);
  }

  return (
    <Disclosure summary={`${t("strength.library.title")} · ${t("strength.library.count", { count: entries.length })}`}>
      <div className="flex flex-col gap-3">
        <p className="text-md text-ink">{t("strength.library.lead")}</p>
        <p className="text-sm text-muted">{t("strength.library.catalog", { count: STRENGTH_EXERCISES.length })}</p>
        <label htmlFor={inputId} className="text-sm font-medium text-ink">{t("strength.library.pasteLabel")}</label>
        <textarea
          id={inputId}
          rows={5}
          aria-describedby={helpId}
          spellCheck={false}
          className={controlClass({ className: "w-full py-2 font-numeric" })}
          placeholder={t("strength.library.pastePlaceholder")}
          value={text}
          onChange={(e) => { setText(e.target.value); setNotice(""); }}
        />
        <p id={helpId} className="text-sm text-muted">{t("strength.library.formatHelp")}</p>
        <div className="flex flex-wrap items-center gap-3">
          <Button onClick={() => void add()} disabled={text.trim() === ""}>{t("strength.library.add")}</Button>
          <p role="status" className="text-sm text-ink">{notice}</p>
        </div>

        {entries.length === 0 ? (
          <p className="text-sm text-muted">{t("strength.library.empty")}</p>
        ) : (
          <>
            {[...groups].map(([group, items]) => (
              <section key={group} className="flex flex-col gap-1">
                <h3 className="text-sm font-semibold text-muted">{group} · {items.length}</h3>
                <ul className="flex flex-col">
                  {items.map((e) => {
                    const link = safeVideoUrl(e.videoUrl);
                    return (
                      <li key={e.id} className="flex flex-wrap items-center gap-x-3 border-t border-line py-1 first:border-t-0">
                        <span className="min-w-0 flex-1 text-md text-ink">{e.name}</span>
                        {link ? (
                          <a href={link} target="_blank" rel="noopener noreferrer" className="text-sm font-medium text-accent underline">
                            {t("strength.library.video")}
                          </a>
                        ) : null}
                        <Button
                          variant="ghost"
                          size="sm"
                          aria-label={t("strength.library.removeNamed", { name: e.name })}
                          onClick={() => void repo.removeLibraryEntry(e.id).then(onChanged)}
                        >
                          {t("strength.library.remove")}
                        </Button>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
            <div>
              <Button variant="secondary" size="sm" onClick={() => setClearing(true)}>{t("strength.library.clear")}</Button>
            </div>
          </>
        )}
      </div>
      <ConfirmDialog
        open={clearing}
        message={t("strength.library.clearConfirm")}
        confirmLabel={t("strength.library.clearYes")}
        onCancel={() => setClearing(false)}
        onConfirm={() => {
          setClearing(false);
          void repo.clearLibrary().then(onChanged);
        }}
      />
    </Disclosure>
  );
}
