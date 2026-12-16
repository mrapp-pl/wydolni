"use client";

import { useState } from "react";
import type { StrengthExportLabels } from "@wydolni/core/strength-export";
import type { LoadedProgram } from "@wydolni/data/strength";
import { buildStrengthExport } from "@wydolni/data/strength-export";
import { XLSX_MIME } from "@wydolni/data/xlsx";
import { t } from "@wydolni/ui-tokens/i18n";
import { Button } from "@/components/ui/Button";

/** Texts of the downloaded sheet that are not part of the import format (from the translation files). */
export const strengthExportLabels: StrengthExportLabels = {
  status: t("strength.export.status"),
  done: t("strength.export.doneCol"),
  athleteNote: t("strength.export.athleteNote"),
  coachReply: t("strength.export.coachReply"),
  statusText: (s) =>
    ({ as_planned: t("strength.export.asPlanned"), changed: t("strength.export.changed"), skipped: t("strength.export.skipped"), substituted: t("strength.export.substituted") })[s],
  side: (s) => (s === "left" ? t("strength.export.left") : t("strength.export.right")),
  substitute: (name) => t("strength.export.substitute", { name }),
  accessoryTitle: (n) => t("strength.export.accessoryTitle", { n }),
};

/** Downloads the whole program (all weeks, with logged results) as .xlsx in the layout the import reads. Built in the browser. */
export function StrengthExportButton({ loaded }: { loaded: LoadedProgram }) {
  const [message, setMessage] = useState("");

  function download() {
    try {
      const file = buildStrengthExport(loaded, strengthExportLabels);
      if (file === null) {
        setMessage(t("strength.export.empty"));
        return;
      }
      const url = URL.createObjectURL(new Blob([file.bytes as BlobPart], { type: XLSX_MIME }));
      const link = document.createElement("a");
      link.href = url;
      link.download = file.fileName;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setMessage(t("strength.export.done", { file: file.fileName }));
    } catch {
      setMessage(t("strength.export.error"));
    }
  }

  return (
    <>
      <Button size="sm" variant="secondary" onClick={download}>{t("strength.export.action")}</Button>
      <span role="status" className="basis-full text-sm text-ink empty:hidden">{message}</span>
    </>
  );
}
