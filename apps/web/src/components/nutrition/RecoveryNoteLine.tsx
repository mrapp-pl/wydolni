"use client";

import { useState } from "react";
import { localDay } from "@wydolni/core/local-day";
import type { RecoveryMealNote } from "@wydolni/core/recovery-meal";
import { t } from "@wydolni/ui-tokens/i18n";
import { Notice } from "@/components/ui/Notice";
import { fmt } from "./format";

const keyOf = (day: string) => `wydolni.recoveryNote.dismissed.${day}`;

function wasDismissed(day: string): boolean {
  try {
    return window.localStorage.getItem(keyOf(day)) === "1";
  } catch {
    return false;
  }
}

/** One neutral line after a long or hard session: carbs and protein logged in the next hours. Dismissible per day; past days state facts only. */
export function RecoveryNoteLine({ note, day }: { note: RecoveryMealNote; day: string }) {
  const [hidden, setHidden] = useState(() => (typeof window === "undefined" ? false : wasDismissed(day)));
  if (hidden) return null;
  const known = (n: RecoveryMealNote["carbs"]) => (n.loggedG === null ? t("nutrition.recoveryNote.unknown") : fmt(n.loggedG, 0));
  const hints = note.hints.map((h) => t(h === "carbs" ? "nutrition.recoveryNote.hintCarbs" : "nutrition.recoveryNote.hintProtein")).join(" i ");
  // A past day (back-filled meals with typed times) states the facts only: there is nothing left to add.
  const past = day < localDay();
  const text = t(note.status === "low" ? (past ? "nutrition.recoveryNote.lowPast" : "nutrition.recoveryNote.low") : "nutrition.recoveryNote.ok", {
    carbs: known(note.carbs),
    protein: known(note.protein),
    carbsTarget: fmt(note.carbs.targetG, 0),
    proteinTarget: fmt(note.protein.targetG, 0),
    hints,
  });
  return (
    <Notice tone="info">
      <span>{text}</span>{" "}
      <button
        type="button"
        className="min-h-11 text-sm underline"
        onClick={() => {
          try {
            window.localStorage.setItem(keyOf(day), "1");
          } catch {
            /* storage unavailable: hide for this visit only */
          }
          setHidden(true);
        }}
      >
        {t(past ? "nutrition.recoveryNote.dismissPast" : "nutrition.recoveryNote.dismiss")}
      </button>
    </Notice>
  );
}
