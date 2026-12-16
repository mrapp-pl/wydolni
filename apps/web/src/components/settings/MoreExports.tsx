"use client";

import { activitiesToCsv } from "@wydolni/core/activity-csv";
import { wellnessToCsv } from "@wydolni/core/wellness-csv";
import { todayLocal } from "@wydolni/core/calendar";
import { isModuleOn } from "@wydolni/core/app-modules";
import { loadCsvExport } from "@wydolni/data/csv-export";
import { createWellnessRepo } from "@wydolni/data/wellness";
import { t } from "@wydolni/ui-tokens/i18n";
import { useEffect, useMemo, useState } from "react";
import { useActivities } from "@/components/journal/useJournal";
import { ConsentGate } from "@/components/legal/ConsentGate";
import { ExportCard } from "@/components/nutrition/ExportCard";
import { useRepos } from "@/components/nutrition/model";
import { useToday } from "@/components/nutrition/ui";
import { Button } from "@/components/ui/Button";
import { DailyExportCard } from "@/components/settings/DailyExportCard";
import { downloadBlob } from "@/lib/download";
import { getStore } from "@/lib/data";
import { useModules } from "@/lib/modules";

/** Pozostałe eksporty (CSV treningów, miesięczny XLSX) obok kopii JSON — każdy z jednozdaniowym opisem. */
export function MoreExports() {
  const { rows } = useActivities();
  const repos = useRepos();
  const day = useToday();
  const wellness = useMemo(() => createWellnessRepo(getStore()), []);
  const [bodyCsv, setBodyCsv] = useState<string | null | undefined>(undefined);
  const strengthOn = isModuleOn(useModules(), "strength");
  const [strengthEmpty, setStrengthEmpty] = useState(false);

  async function downloadStrength() {
    const out = await loadCsvExport(getStore(), "strength", todayLocal()).catch(() => null);
    setStrengthEmpty(out === null);
    if (out) downloadBlob(new Blob([out.text], { type: "text/csv;charset=utf-8" }), out.name);
  }
  useEffect(() => {
    let cancelled = false;
    wellness
      .range("0000-01-01", "9999-12-31")
      .then((all) => {
        if (cancelled) return;
        const csv = wellnessToCsv(all);
        setBodyCsv(csv.split("\r\n").length > 2 ? csv : null);
      })
      .catch(() => !cancelled && setBodyCsv(null));
    return () => {
      cancelled = true;
    };
  }, [wellness]);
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
      <div className="flex flex-col gap-2" data-testid="body-export">
        <h5 className="text-sm font-semibold text-ink">{t("settings.data.export.more.bodyTitle")}</h5>
        <p className="max-w-prose text-sm text-muted">{t("settings.data.export.more.bodyLead")}</p>
        {bodyCsv === null ? <p className="text-sm text-muted">{t("settings.data.export.more.bodyEmpty")}</p> : null}
        <Button
          variant="secondary"
          className="self-start"
          disabled={!bodyCsv}
          onClick={() => bodyCsv && downloadBlob(new Blob([bodyCsv], { type: "text/csv;charset=utf-8" }), `wydolni-dane-ciala-${todayLocal()}.csv`)}
        >
          {t("settings.data.export.more.bodyAction")}
        </Button>
      </div>
      {strengthOn ? (
        <div className="flex flex-col gap-2" data-testid="strength-export">
          <h5 className="text-sm font-semibold text-ink">{t("settings.data.export.more.strengthTitle")}</h5>
          <p className="max-w-prose text-sm text-muted">{t("settings.data.export.more.strengthLead")}</p>
          {strengthEmpty ? <p role="status" className="text-sm text-muted">{t("settings.data.export.more.strengthEmpty")}</p> : null}
          <Button variant="secondary" className="self-start" onClick={() => void downloadStrength()}>
            {t("settings.data.export.more.strengthAction")}
          </Button>
        </div>
      ) : null}
      {/* Ta sama zgoda co na ekranie Żywienie: bez niej arkusz (jedzenie, waga) się nie pokazuje. */}
      <ConsentGate purpose="nutrition_data" fallback={null}>
        <DailyExportCard repos={repos} activities={rows} />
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
