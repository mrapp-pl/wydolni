"use client";

import { dailyCsvHasRows, dailyExportCsv } from "@wydolni/core/daily-csv";
import { todayLocal } from "@wydolni/core/calendar";
import type { CsvActivity } from "@wydolni/core/activity-csv";
import { t } from "@wydolni/ui-tokens/i18n";
import { useState } from "react";
import type { Repos } from "@/components/nutrition/model";
import { Button } from "@/components/ui/Button";
import { downloadBlob } from "@/lib/download";

const FROM = "0000-01-01";
const TO = "9999-12-31";

/** One combined per-day CSV of the signed-in user's own data; built on this device when the button is pressed. */
export function DailyExportCard({ repos, activities }: { repos: Repos; activities: readonly CsvActivity[] | null | undefined }) {
  const [empty, setEmpty] = useState(false);
  const [failed, setFailed] = useState(false);

  async function download() {
    setFailed(false);
    try {
      const [meals, water, wellness] = await Promise.all([
        repos.nutrition.mealsBetween(FROM, TO),
        repos.nutrition.waterBetween(FROM, TO),
        repos.wellness.range(FROM, TO),
      ]);
      const all = [...(meals ?? [])].map((m) => m.day).concat(wellness.map((w) => w.day), (activities ?? []).map((a) => a.local_date), water.map((w) => w.day));
      const days = all.filter(Boolean).sort();
      const from = days[0];
      const to = days.at(-1);
      const csv = from && to ? dailyExportCsv({ from, to, meals, water, wellness, activities: activities ?? [] }) : "";
      if (!dailyCsvHasRows(csv)) {
        setEmpty(true);
        return;
      }
      setEmpty(false);
      downloadBlob(new Blob([csv], { type: "text/csv;charset=utf-8" }), `wydolni-dane-dzienne-${todayLocal()}.csv`);
    } catch {
      setFailed(true);
    }
  }

  return (
    <div className="flex flex-col gap-2" data-testid="daily-export">
      <h5 className="text-sm font-semibold text-ink">{t("settings.data.export.more.dailyTitle")}</h5>
      <p className="max-w-prose text-sm text-muted">{t("settings.data.export.more.dailyLead")}</p>
      {empty ? <p className="text-sm text-muted">{t("settings.data.export.more.dailyEmpty")}</p> : null}
      {failed ? <p role="alert" className="text-sm text-muted">{t("settings.data.export.more.dailyFailed")}</p> : null}
      <Button variant="secondary" className="self-start" onClick={download}>
        {t("settings.data.export.more.dailyAction")}
      </Button>
    </div>
  );
}
