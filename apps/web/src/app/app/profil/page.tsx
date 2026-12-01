import type { Metadata } from "next";
import { t } from "@wydolni/ui-tokens/i18n";
import { ModeCard } from "@/components/panel/ModeCard";
import { BackToMore } from "@/components/plan/BackToMore";
import { ProfileView } from "@/components/plan/ProfileView";
import { PageHeader } from "@/components/ui/PageHeader";

export const metadata: Metadata = { title: t("panel.profile.title") };

export default function ProfilePage() {
  return (
    <>
      <BackToMore />
      <PageHeader title={t("panel.profile.title")} />
      <ModeCard />
      <ProfileView />
    </>
  );
}
