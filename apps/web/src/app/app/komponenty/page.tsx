import type { Metadata } from "next";
import { t } from "@wydolni/ui-tokens/i18n";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Field } from "@/components/ui/Field";
import { PageHeader } from "@/components/ui/PageHeader";

// Podgląd komponentów do przeglądów wyglądu (design-refinement). Poza menu, bez danych.
export const metadata: Metadata = { title: t("preview.title") };

export default function ComponentsPreviewPage() {
  return (
    <>
      <PageHeader title={t("preview.title")} lead={t("preview.lead")} />

      <Card className="flex flex-col gap-4">
        <h2 className="text-lg font-semibold">{t("preview.buttons")}</h2>
        <div className="flex flex-wrap gap-3">
          <Button>{t("preview.primary")}</Button>
          <Button variant="secondary">{t("preview.secondary")}</Button>
          <Button variant="ghost">{t("preview.ghost")}</Button>
          <Button disabled>{t("preview.disabled")}</Button>
        </div>
      </Card>

      <Card className="flex flex-col gap-4">
        <h2 className="text-lg font-semibold">{t("preview.fields")}</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t("preview.fieldLabel")} hint={t("preview.fieldHint")} inputMode="decimal" numeric />
          <Field label={t("preview.fieldErrorLabel")} error={t("preview.fieldError")} numeric />
        </div>
      </Card>

      <Card className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold">{t("preview.card")}</h2>
        <p className="text-md text-muted">{t("preview.cardText")}</p>
      </Card>

      <Card>
        <h2 className="text-lg font-semibold">{t("preview.empty")}</h2>
        <EmptyState icon="journal" text={t("panel.journal.empty")} />
      </Card>
    </>
  );
}
