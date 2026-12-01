import type { Metadata } from "next";
import { t } from "@wydolni/ui-tokens/i18n";
import { AccountsSoon, AuthCard } from "@/components/auth/AuthCard";
import { ResetRequestForm } from "@/components/auth/PasswordForms";
import { accountsEnabled } from "@/lib/supabase/config";

export const metadata: Metadata = {
  title: t("auth.reset.title"),
  robots: { index: false, follow: false },
};

export default function ResetPage() {
  if (!accountsEnabled()) return <AccountsSoon />;
  return (
    <AuthCard title={t("auth.reset.title")} lead={t("auth.reset.lead")}>
      <ResetRequestForm />
    </AuthCard>
  );
}
