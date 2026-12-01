import type { Metadata } from "next";
import { Suspense } from "react";
import { t } from "@wydolni/ui-tokens/i18n";
import { AccountsSoon, AuthCard } from "@/components/auth/AuthCard";
import { LoginForm } from "@/components/auth/LoginForm";
import { accountsEnabled, oauthProviders, panelRequiresLogin, registrationEnabled } from "@/lib/supabase/config";

export const metadata: Metadata = {
  title: t("auth.login.title"),
  robots: { index: false, follow: true },
};

export default function LoginPage() {
  if (!accountsEnabled()) return <AccountsSoon />;
  return (
    <AuthCard title={t("auth.login.title")} lead={t("auth.login.lead")}>
      {/* useSearchParams (komunikat o nieważnym linku) wymaga granicy Suspense przy prerenderze. */}
      <Suspense fallback={null}>
        <LoginForm providers={oauthProviders()} registration={registrationEnabled()} localMode={!panelRequiresLogin()} />
      </Suspense>
    </AuthCard>
  );
}
