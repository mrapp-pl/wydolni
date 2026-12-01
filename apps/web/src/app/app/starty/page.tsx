import type { Metadata } from "next";
import { t } from "@wydolni/ui-tokens/i18n";
import { RacesView } from "@/components/plan/RacesView";
import { BackToMore } from "@/components/plan/BackToMore";
import { PageHeader } from "@/components/ui/PageHeader";

export const metadata: Metadata = { title: t("panel.races.title") };

export default function RacesPage() {
  return (
    <>
      <BackToMore />
      <PageHeader title={t("panel.races.title")} lead={t("races.lead")} />
      <RacesView />
    </>
  );
}
