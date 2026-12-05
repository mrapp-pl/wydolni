import type { Metadata } from "next";
import { t } from "@wydolni/ui-tokens/i18n";
import { WeekView } from "@/components/dashboard/WeekView";
import { PanelPage } from "@/components/panel/PanelPage";

export const metadata: Metadata = { title: t("dashboard.weekView.title") };

export default function WeekPage() {
  return (
    <PanelPage title={t("dashboard.weekView.title")} back={{ href: "/app", label: t("dashboard.title") }}>
      <WeekView />
    </PanelPage>
  );
}
