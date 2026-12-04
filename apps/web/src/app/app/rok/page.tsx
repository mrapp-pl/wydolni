import type { Metadata } from "next";
import { t } from "@wydolni/ui-tokens/i18n";
import { YearScreen } from "@/components/journal/YearScreen";
import { PanelPage } from "@/components/panel/PanelPage";

export const metadata: Metadata = { title: t("journal.year.title") };

export default function YearPage() {
  return (
    <PanelPage title={t("journal.year.title")} lead={t("journal.year.lead")}>
      <YearScreen />
    </PanelPage>
  );
}
