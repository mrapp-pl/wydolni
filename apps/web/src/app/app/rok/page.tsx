import type { Metadata } from "next";
import { t } from "@wydolni/ui-tokens/i18n";
import { YearScreen } from "@/components/journal/YearScreen";
import { PageHeader } from "@/components/ui/PageHeader";

export const metadata: Metadata = { title: t("journal.year.title") };

export default function YearPage() {
  return (
    <>
      <PageHeader title={t("journal.year.title")} lead={t("journal.year.lead")} />
      <YearScreen />
    </>
  );
}
