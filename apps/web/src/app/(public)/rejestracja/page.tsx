import type { Metadata } from "next";
import { t } from "@wydolni/ui-tokens/i18n";
import { AccountsSoon, AuthCard, TextLink } from "@/components/auth/AuthCard";
import { RegisterForm } from "@/components/auth/RegisterForm";
import { ButtonLink } from "@/components/ui/Button";
import { accountsEnabled, panelRequiresLogin, registrationEnabled } from "@/lib/supabase/config";

export const metadata: Metadata = {
  title: t("auth.register.title"),
  robots: { index: false, follow: true },
};

export default function RegisterPage() {
  if (!accountsEnabled()) return <AccountsSoon />;
  if (!registrationEnabled()) {
    // Panel tylko dla zalogowanych: nie zachęcamy do trybu bez konta, tylko do kontaktu.
    const inviteOnly = panelRequiresLogin();
    return (
      <AuthCard title={t("auth.register.closed.title")}>
        <p className="text-md text-ink" data-testid="registration-closed">
          {t(inviteOnly ? "auth.register.closed.invite" : "auth.register.closed.lead")}
        </p>
        {inviteOnly ? null : (
          <ButtonLink href="/app" className="self-start">
            {t("auth.soon.action")}
          </ButtonLink>
        )}
        <p className="text-md text-muted">
          {t("auth.register.hasAccount")} <TextLink href="/logowanie">{t("auth.login.submit")}</TextLink>
        </p>
      </AuthCard>
    );
  }
  return (
    <AuthCard title={t("auth.register.title")} lead={t("auth.register.lead")}>
      <RegisterForm />
    </AuthCard>
  );
}
