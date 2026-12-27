import type { Metadata } from "next";
import { t } from "@wydolni/ui-tokens/i18n";
import { ConsentsSection } from "@/components/legal/ConsentsSection";
import { CookiesSection } from "@/components/legal/CookiesSection";
import { DocumentsSection } from "@/components/legal/DocumentsSection";
import { CoachInviteSection } from "@/components/settings/CoachInviteSection";
import { ConnectionsLink } from "@/components/settings/ConnectionsLink";
import { SettingsView } from "@/components/settings/SettingsView";
import { PanelPage } from "@/components/panel/PanelPage";
import { analyticsEnabled } from "@/lib/analytics-consent";
import { legalDocsDraft } from "@/lib/legal";

export const metadata: Metadata = { title: t("panel.settings.title") };

export default function SettingsPage() {
  return (
    <PanelPage title={t("panel.settings.title")} lead={t("settings.lead")} backToMore>
      <ConnectionsLink />
      <SettingsView />
      <CoachInviteSection />
      <ConsentsSection />
      <CookiesSection analyticsEnabled={analyticsEnabled()} />
      <DocumentsSection draft={legalDocsDraft()} />
    </PanelPage>
  );
}
