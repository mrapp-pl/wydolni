"use client";

import { activitiesToCsv } from "@wydolni/core/activity-csv";
import { todayLocal } from "@wydolni/core/calendar";
import { t } from "@wydolni/ui-tokens/i18n";
import { useActivities } from "@/components/journal/useJournal";
import { ConsentGate } from "@/components/legal/ConsentGate";
import { ExportCard } from "@/components/nutrition/ExportCard";
import { useRepos } from "@/components/nutrition/model";
import { useToday } from "@/components/nutrition/ui";
import { Button } from "@/components/ui/Button";
import { downloadBlob } from "@/lib/download";

/** Pozostałe eksporty (CSV treningów, miesięczny XLSX) obok kopii JSON — każdy z jednozdaniowym opisem. */
export function MoreExports() {
  const { rows } = useActivities();
  const repos = useRepos();
  const day = useToday();
  return (
    <div className="flex flex-col gap-4 pt-2" data-testid="more-exports">
      <h4 className="text-md font-semibold text-ink">{t("settings.data.export.more.title")}</h4>
      <div className="flex flex-col gap-2">
        <h5 className="text-sm font-semibold text-ink">{t("settings.data.export.more.csvTitle")}</h5>
        <p className="max-w-prose text-sm text-muted">{t("settings.data.export.more.csvLead")}</p>
        {rows && rows.length === 0 ? <p className="text-sm text-muted">{t("settings.data.export.more.csvEmpty")}</p> : null}
        <Button
          variant="secondary"
          className="self-start"
          disabled={!rows || rows.length === 0}
          onClick={() => rows && downloadBlob(new Blob([activitiesToCsv(rows)], { type: "text/csv;charset=utf-8" }), `wydolni-treningi-${todayLocal()}.csv`)}
        >
          {t("journal.exportCsv")}
        </Button>
      </div>
      {/* Ta sama zgoda co na ekranie Żywienie: bez niej arkusz (jedzenie, waga) się nie pokazuje. */}
      <ConsentGate purpose="nutrition_data" fallback={null}>
        {day ? (
          <div className="flex flex-col gap-2">
            <h5 className="text-sm font-semibold text-ink">{t("settings.data.export.more.xlsxTitle")}</h5>
            <p className="max-w-prose text-sm text-muted">{t("settings.data.export.more.xlsxLead")}</p>
            <ExportCard day={day} repos={repos} embedded />
          </div>
        ) : null}
      </ConsentGate>
    </div>
  );
}
