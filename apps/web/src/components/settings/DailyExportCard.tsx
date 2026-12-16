"use client";

import { dailyCsvHasRows, dailyExportCsv } from "@wydolni/core/daily-csv";
import { todayLocal } from "@wydolni/core/calendar";
import { type StrengthDayInput, strengthDays } from "@wydolni/core/strength-daily";
import type { CsvActivity } from "@wydolni/core/activity-csv";
import { t } from "@wydolni/ui-tokens/i18n";
import { useState } from "react";
import type { Repos } from "@/components/nutrition/model";
import { strengthRepo } from "@/components/strength/data";
import { Button } from "@/components/ui/Button";
import { downloadBlob } from "@/lib/download";

const FROM = "0000-01-01";
const TO = "9999-12-31";

/** The user's own strength log as per-day numbers; a failure here must not block the rest of the export. */
async function loadStrengthDays() {
  try {
    const repo = strengthRepo();
    const inputs: StrengthDayInput[] = [];
    for (const program of await repo.listPrograms()) {
      const loaded = await repo.load(program.id);
      if (!loaded) continue;
      // Main sessions and the accessory block go in separately: accessory sets add volume, not an extra session.
      for (const [blocks, accessory] of [[loaded.sessions, false], [loaded.accessory, true]] as const) {
        const items = blocks.flatMap((s) => s.items);
        inputs.push({
          prescriptions: items.map((i) => i.prescription),
          logs: items.flatMap((i) => (i.log ? [i.log] : [])),
          accessory,
        });
      }
    }
    return strengthDays(inputs);
  } catch {
    return [];
  }
}

/** One combined per-day CSV of the signed-in user's own data; built on this device when the button is pressed. */
export function DailyExportCard({ repos, activities }: { repos: Repos; activities: readonly CsvActivity[] | null | undefined }) {
  const [empty, setEmpty] = useState(false);
  const [failed, setFailed] = useState(false);

  async function download() {
    setFailed(false);
    try {
      const [meals, water, wellness, strength] = await Promise.all([
        repos.nutrition.mealsBetween(FROM, TO),
        repos.nutrition.waterBetween(FROM, TO),
        repos.wellness.range(FROM, TO),
        loadStrengthDays(),
      ]);
      const all = [...(meals ?? [])].map((m) => m.day).concat(wellness.map((w) => w.day), (activities ?? []).map((a) => a.local_date), water.map((w) => w.day), strength.map((d) => d.day));
      const days = all.filter(Boolean).sort();
      const from = days[0];
      const to = days.at(-1);
      const csv = from && to ? dailyExportCsv({ from, to, meals, water, wellness, activities: activities ?? [], strength }) : "";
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
