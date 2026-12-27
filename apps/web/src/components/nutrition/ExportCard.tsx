"use client";

import { useState } from "react";
import { buildMonthlyExport, type ExportLabels } from "@wydolni/data/monthly-export";
import { XLSX_MIME } from "@wydolni/data/xlsx";
import { t } from "@wydolni/ui-tokens/i18n";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Field } from "@/components/ui/Field";
import type { Repos } from "./model";
import { SectionTitle } from "./ui";
import { Notice } from "@/components/ui/Notice";
import { toPolishDecimalText } from "@wydolni/core/calculators";

/** Teksty arkusza z plików tłumaczeń (nazwy kart, kolumn i typów). */
export const exportLabels: ExportLabels = {
  sheet: (key) => t(`nutrition.export.sheets.${key}`),
  column: (key) => t(`nutrition.export.columns.${key}`),
  mealType: (type) => t(`nutrition.meals.types.${type}`),
  dayKind: (kind) => t(`nutrition.dayKind.${kind}`),
  sport: (sport) => t(`journal.sport.${sport}`),
  planStatus: (status) => t(`plan.status.${status}`),
  racePriority: (priority) => t(`races.priority.${priority}`),
  shoeRole: (role) => t(`shoes.roles.${role}`),
  shoeWear: (wear) => t(`shoes.wear.${wear}`),
  amountUnit: (unit, value) => t(`nutrition.export.amount.${unit}`, { value: toPolishDecimalText(value) }),
  offSource: t("nutrition.export.offSource"),
  ownSource: t("nutrition.export.ownSource"),
};

/** Eksport miesięczny do arkusza XLSX — plik powstaje w przeglądarce, nic nie jest wysyłane. */
export function ExportCard({ day, repos, embedded = false }: { day: string; repos: Repos; embedded?: boolean }) {
  const [month, setMonth] = useState(day.slice(0, 7));
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: "ok" | "warn"; text: string } | null>(null);

  async function download() {
    if (!/^\d{4}-\d{2}$/.test(month)) return;
    setBusy(true);
    setMessage(null);
    try {
      const { fileName, bytes } = await buildMonthlyExport(repos.store, month, exportLabels, { raceForecast: false });
      const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: XLSX_MIME }));
      const link = document.createElement("a");
      link.href = url;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setMessage({ tone: "ok", text: t("nutrition.export.done", { file: fileName }) });
    } catch {
      setMessage({ tone: "warn", text: t("nutrition.export.error") });
    } finally {
      setBusy(false);
    }
  }

  const body = (
    <>
      <div className="flex flex-wrap items-end gap-3">
        <Field label={t("nutrition.export.month")} type="month" value={month} onChange={(e) => setMonth(e.target.value)} className="min-w-0 basis-48" />
        <Button variant="secondary" onClick={() => void download()} disabled={busy || !/^\d{4}-\d{2}$/.test(month)}>
          {busy ? t("nutrition.export.working") : t("nutrition.export.download")}
        </Button>
      </div>
      <p className="text-sm text-muted">{t("nutrition.export.stravaNote")}</p>
      {message ? (
        <div role="status">
          <Notice tone={message.tone}>{message.text}</Notice>
        </div>
      ) : null}
    </>
  );

  if (embedded) return <div className="flex flex-col gap-3">{body}</div>;

  return (
    <Card className="flex flex-col gap-4" aria-labelledby="export-title">
      <div className="flex flex-col gap-1">
        <SectionTitle id="export-title">{t("nutrition.export.title")}</SectionTitle>
        <p className="text-sm text-muted">{t("nutrition.export.lead")}</p>
      </div>
      {body}
    </Card>
  );
}
