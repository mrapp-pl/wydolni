import type { Metadata } from "next";
import { t } from "@wydolni/ui-tokens/i18n";
import { AccountsSoon, AuthCard } from "@/components/auth/AuthCard";
import { NewPasswordForm } from "@/components/auth/PasswordForms";
import { accountsEnabled } from "@/lib/supabase/config";

export const metadata: Metadata = {
  title: t("auth.newPassword.title"),
  robots: { index: false, follow: false },
};

export default function NewPasswordPage() {
  if (!accountsEnabled()) return <AccountsSoon />;
  return (
    <AuthCard title={t("auth.newPassword.title")} lead={t("auth.newPassword.lead")}>
      <NewPasswordForm />
    </AuthCard>
  );
}
