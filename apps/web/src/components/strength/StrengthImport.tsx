"use client";

import { useId, useState } from "react";
import { parseCoachSheet, type ImportDraft, type ImportIssue } from "@wydolni/core/strength-import";
import { saveImportedProgram } from "@wydolni/data/strength-import";
import { readXlsx, type ReadSheet } from "@wydolni/data/xlsx-import";
import { t, type MessageKey } from "@wydolni/ui-tokens/i18n";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Field } from "@/components/ui/Field";
import { SectionTitle } from "@/components/ui/SectionTitle";
import { strengthRepo } from "./data";

const MAX_BYTES = 10 * 1024 * 1024;

const ISSUE_KEY: Record<ImportIssue["kind"], MessageKey | null> = {
  no_blocks: null,
  no_week: "strength.import.issueNoWeek",
  no_session: "strength.import.issueNoSession",
  bad_sets: "strength.import.issueNotation",
  bad_notation: "strength.import.issueNotation",
  bad_video: "strength.import.issueVideo",
};

/** First few exercise names of a session for the preview ("a, b, c…"). */
function previewNames(names: string[]): string {
  const shown = names.filter((n) => n.trim() !== "").slice(0, 3).join(", ");
  return names.length > 3 ? `${shown}…` : shown;
}

/** Import arkusza trenera (.xlsx) z podglądem; zapis jako nowy plan w trybie lokalnym. */
export function StrengthImport({ onImported }: { onImported: (programId: string, title: string) => void }) {
  const inputId = useId();
  const [sheets, setSheets] = useState<ReadSheet[] | null>(null);
  const [sheetIndex, setSheetIndex] = useState(0);
  const [title, setTitle] = useState("");
  const [state, setState] = useState<"idle" | "reading" | "error" | "toobig" | "saving" | "saveerror">("idle");
  const [fileName, setFileName] = useState("");

  const sheet = sheets?.[sheetIndex] ?? null;
  const draft: ImportDraft | null = sheet ? parseCoachSheet(sheet.grid, sheet.comments) : null;

  async function onFile(file: File | undefined) {
    if (!file) return;
    if (file.size > MAX_BYTES) {
      setState("toobig");
      return;
    }
    setState("reading");
    try {
      const read = await readXlsx(new Uint8Array(await file.arrayBuffer()));
      const best = Math.max(0, read.findIndex((s) => parseCoachSheet(s.grid, s.comments).exerciseCount > 0));
      setSheets(read);
      setSheetIndex(best);
      setFileName(file.name);
      setTitle(file.name.replace(/\.xlsx$/i, "").slice(0, 80));
      setState("idle");
    } catch {
      setSheets(null);
      setState("error");
    }
  }

  async function save() {
    if (!draft || draft.exerciseCount === 0 || title.trim() === "") return;
    setState("saving");
    try {
      const id = await saveImportedProgram(strengthRepo(), title.trim(), draft);
      setSheets(null);
      setState("idle");
      onImported(id, title.trim());
    } catch {
      setState("saveerror");
    }
  }

  const noteCount = draft?.sessions.reduce((n, s) => n + s.exercises.filter((e) => e.athleteNote !== "").length, 0) ?? 0;

  return (
    <Card>
      <SectionTitle note={t("strength.import.lead")}>{t("strength.import.title")}</SectionTitle>
      <div className="mt-3 flex flex-col gap-3">
        <div>
          <label htmlFor={inputId} className="mb-1 block text-sm font-medium text-ink">{t("strength.import.choose")}</label>
          <input
            id={inputId}
            type="file"
            accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            className="block min-h-11 w-full text-md text-ink"
            onChange={(e) => { void onFile(e.target.files?.[0]); e.target.value = ""; }}
          />
        </div>
        <p role="status" className="text-sm text-muted">
          {state === "reading" ? t("strength.import.reading") : ""}
          {state === "error" ? t("strength.import.readError") : ""}
          {state === "toobig" ? t("strength.import.tooBig") : ""}
          {state === "saveerror" ? t("strength.import.saveError") : ""}
          {state === "idle" && sheets && fileName ? t("strength.import.loaded", { name: fileName }) : ""}
        </p>

        {sheets && sheets.length > 1 ? (
          <div role="group" aria-label={t("strength.import.sheetPick")} className="flex flex-wrap gap-2">
            {sheets.map((s, i) => (
              <Button key={`${s.name}-${i}`} size="sm" variant={i === sheetIndex ? "primary" : "secondary"} aria-pressed={i === sheetIndex} onClick={() => setSheetIndex(i)}>
                {s.name}
              </Button>
            ))}
          </div>
        ) : null}

        {draft ? (
          draft.exerciseCount === 0 ? (
            <p className="text-md text-ink">{t("strength.import.noBlocks")}</p>
          ) : (
            <>
              <p className="text-md text-ink">
                {t("strength.import.summary", { weeks: draft.weeks, sessions: draft.sessions.length, count: draft.exerciseCount })}
                {noteCount > 0 ? ` ${t("strength.import.notes", { count: noteCount })}` : ""}
              </p>
              <ul className="flex flex-col gap-1 text-sm text-muted">
                {draft.sessions.map((s) => (
                  <li key={`${s.week}-${s.label}`}>
                    {t("strength.import.weekLine", { week: s.week, label: s.label, count: s.exercises.length })}
                    {s.exercises.length > 0 ? ` — ${previewNames(s.exercises.map((e) => e.exercise))}` : ""}
                  </li>
                ))}
              </ul>
              {draft.issues.length > 0 ? (
                <div>
                  <p className="text-sm font-medium text-ink">{t("strength.import.issuesTitle")}</p>
                  <ul className="mt-1 flex list-disc flex-col gap-1 pl-5 text-sm text-muted">
                    {draft.issues.slice(0, 12).map((i, n) => {
                      const key = ISSUE_KEY[i.kind];
                      return key ? <li key={`${i.where}-${i.kind}-${n}`}>{t(key, { where: i.where })}</li> : null;
                    })}
                  </ul>
                  {draft.issues.length > 12 ? <p className="mt-1 text-sm text-muted">{t("strength.import.moreIssues", { count: draft.issues.length - 12 })}</p> : null}
                </div>
              ) : null}
              <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                <Field className="sm:flex-1" label={t("strength.import.programName")} value={title} onChange={(e) => setTitle(e.target.value)} />
                <Button disabled={title.trim() === "" || state === "saving"} onClick={() => void save()}>{t("strength.import.save")}</Button>
                <Button variant="ghost" onClick={() => setSheets(null)}>{t("strength.import.cancel")}</Button>
              </div>
            </>
          )
        ) : null}
      </div>
    </Card>
  );
}
