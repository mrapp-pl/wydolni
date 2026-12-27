"use client";

import { useState, type ReactNode } from "react";
import type { CsvExportKind } from "@wydolni/data/csv-export";
import { t } from "@wydolni/ui-tokens/i18n";
import { downloadCsvExport } from "@/lib/csv-download";
import { Button } from "./Button";

/** Secondary button that saves one CSV export; when the file cannot be made it says so instead of doing nothing. */
export function CsvDownloadButton({ kind, size, disabled, children }: { kind: CsvExportKind; size?: "sm"; disabled?: boolean; children: ReactNode }) {
  const [failed, setFailed] = useState(false);
  return (
    <span className="inline-flex flex-col items-start gap-1">
      <Button variant="secondary" size={size} disabled={disabled} onClick={async () => setFailed((await downloadCsvExport(kind)) !== "saved")}>
        {children}
      </Button>
      {failed ? (
        <span role="alert" className="text-sm text-bad">
          {t("settings.data.export.error")}
        </span>
      ) : null}
    </span>
  );
}
