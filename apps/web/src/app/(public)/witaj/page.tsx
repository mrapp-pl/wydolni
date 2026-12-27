import type { Metadata } from "next";
import { Suspense } from "react";
import { t } from "@wydolni/ui-tokens/i18n";
import { AccountsSoon, AuthCard } from "@/components/auth/AuthCard";
import { OnboardingForm } from "@/components/auth/OnboardingForm";
import { accountsEnabled } from "@/lib/supabase/config";

export const metadata: Metadata = {
  title: t("auth.onboarding.title"),
  robots: { index: false, follow: false },
};

export default function WelcomePage() {
  if (!accountsEnabled()) return <AccountsSoon />;
  return (
    <AuthCard title={t("auth.onboarding.title")} lead={t("auth.onboarding.lead")}>
      {/* useSearchParams (powrót `?dalej=`, np. na zaproszenie trenera) wymaga granicy Suspense przy prerenderze. */}
      <Suspense fallback={null}>
        <OnboardingForm />
      </Suspense>
    </AuthCard>
  );
}
