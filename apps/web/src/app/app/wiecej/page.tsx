import type { Metadata } from "next";
import { t } from "@wydolni/ui-tokens/i18n";
import { MoreList } from "@/components/panel/PanelNav";
import { InstallCard } from "@/components/pwa/InstallCard";
import { installTexts } from "@/components/pwa/install-texts";
import { FeedbackLinks } from "@/components/site/FeedbackLinks";
import { WhatsNewLinks } from "@/components/panel/WhatsNewLinks";
import { PanelPage } from "@/components/panel/PanelPage";
import { GymInviteCard } from "@/components/strength/GymInviteCard";

export const metadata: Metadata = { title: t("panel.more.title") };

export default function MorePage() {
  return (
    <PanelPage title={t("panel.more.title")}>
      <InstallCard texts={installTexts()} />
      <GymInviteCard className="mb-4" />
      <MoreList />
      <WhatsNewLinks className="mt-5" />
      <FeedbackLinks className="mt-6" />
    </PanelPage>
  );
}
