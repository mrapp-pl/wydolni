import type { Metadata } from "next";
import { t } from "@wydolni/ui-tokens/i18n";
import { BackToMore } from "@/components/plan/BackToMore";
import { ShoesScreen } from "@/components/shoes/ShoesScreen";
import { PageHeader } from "@/components/ui/PageHeader";

export const metadata: Metadata = { title: t("panel.shoes.title") };

export default function ShoesPage() {
  return (
    <>
      <BackToMore />
      <PageHeader title={t("panel.shoes.title")} lead={t("shoes.lead")} />
      <ShoesScreen />
    </>
  );
}
