import type { Metadata } from "next";
import { t } from "@wydolni/ui-tokens/i18n";
import { ModeCard } from "@/components/panel/ModeCard";
import { TilesCard } from "@/components/panel/TilesCard";
import { NameCard } from "@/components/plan/NameCard";
import { ProfileView } from "@/components/plan/ProfileView";
import { PanelPage } from "@/components/panel/PanelPage";

export const metadata: Metadata = { title: t("panel.profile.title") };

export default function ProfilePage() {
  return (
    <PanelPage title={t("panel.profile.title")} backToMore>
      <NameCard />
      <ModeCard />
      <TilesCard />
      <ProfileView />
    </PanelPage>
  );
}
