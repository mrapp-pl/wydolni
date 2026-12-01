import type { Metadata } from "next";
import { t } from "@wydolni/ui-tokens/i18n";
import { ConsentsSection } from "@/components/legal/ConsentsSection";
import { CookiesSection } from "@/components/legal/CookiesSection";
import { DocumentsSection } from "@/components/legal/DocumentsSection";
import { BackToMore } from "@/components/plan/BackToMore";
import { SettingsView } from "@/components/settings/SettingsView";
import { PageHeader } from "@/components/ui/PageHeader";
import { analyticsEnabled } from "@/lib/analytics-consent";
import { legalDocsDraft } from "@/lib/legal";

export const metadata: Metadata = { title: t("panel.settings.title") };

export default function SettingsPage() {
  return (
    <>
      <BackToMore />
      <PageHeader title={t("panel.settings.title")} lead={t("settings.lead")} />
      <SettingsView />
      <ConsentsSection />
      <CookiesSection analyticsEnabled={analyticsEnabled()} />
      <DocumentsSection draft={legalDocsDraft()} />
    </>
  );
}
