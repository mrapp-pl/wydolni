import type { Metadata } from "next";
import { t } from "@wydolni/ui-tokens/i18n";
import { MoreList } from "@/components/panel/PanelNav";
import { InstallCard } from "@/components/pwa/InstallCard";
import { installTexts } from "@/components/pwa/install-texts";
import { FeedbackLinks } from "@/components/site/FeedbackLinks";
import { PageHeader } from "@/components/ui/PageHeader";

export const metadata: Metadata = { title: t("panel.more.title") };

export default function MorePage() {
  return (
    <>
      <PageHeader title={t("panel.more.title")} />
      <InstallCard texts={installTexts()} />
      <MoreList />
      <FeedbackLinks className="mt-6" />
    </>
  );
}
