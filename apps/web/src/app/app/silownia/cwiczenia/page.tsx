import type { Metadata } from "next";
import { Suspense } from "react";
import { t } from "@wydolni/ui-tokens/i18n";
import { PanelPage } from "@/components/panel/PanelPage";
import { ExerciseBrowser } from "@/components/strength/ExerciseBrowser";
import { PanelSkeleton } from "@/components/ui/Skeleton";

export const metadata: Metadata = { title: t("strength.browse.title") };

export default function ExerciseBrowserPage() {
  return (
    <PanelPage title={t("strength.browse.title")} lead={t("strength.browse.lead")} back={{ href: "/app/silownia", label: t("strength.browse.back") }}>
      <Suspense fallback={<PanelSkeleton variant="list" bare />}>
        <ExerciseBrowser />
      </Suspense>
    </PanelPage>
  );
}
