import Link from "next/link";
import type { ReactNode } from "react";
import { t } from "@wydolni/ui-tokens/i18n";
import { ButtonLink } from "@/components/ui/Button";

import { Card } from "@/components/ui/Card";
import { H1_CLASS } from "@/components/ui/layout";
import { Notice } from "@/components/ui/Notice";

/** Wąska kolumna ekranów konta (logowanie, rejestracja, reset, onboarding). */
export function AuthCard({ title, lead, children }: { title: string; lead?: string; children: ReactNode }) {
  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-4">
      <header className="flex flex-col gap-2">
        <h1 className={H1_CLASS}>{title}</h1>
        {lead ? <p className="text-md text-muted">{lead}</p> : null}
      </header>
      <Card className="flex flex-col gap-5">{children}</Card>
    </div>
  );
}

/** Stan „Konta wkrótce” (brak konfiguracji Supabase): aplikacja działa w trybie lokalnym. */
export function AccountsSoon() {
  return (
    <AuthCard title={t("auth.soon.title")}>
      <p className="text-md text-ink" data-testid="accounts-soon">
        {t("auth.soon.lead")}
      </p>
      <ButtonLink href="/app" className="self-start">
        {t("auth.soon.action")}
      </ButtonLink>
    </AuthCard>
  );
}

/** Odnośnik tekstowy w formularzach konta. */
export function TextLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="font-semibold text-ink underline underline-offset-4 hover:text-accent">
      {children}
    </Link>
  );
}

export type AuthMessageData = { tone: "ok" | "warn"; text: string } | null;

/**
 * Komunikat formularza konta w stałych regionach (są w DOM jeszcze przed treścią — czytniki ogłaszają dopiero
 * zmianę zawartości): błąd = role="alert", sukces = role="status" (aria-live polite). Puste regiony nie zajmują miejsca.
 */
export function AuthMessage({ message }: { message: AuthMessageData }) {
  return (
    <>
      <div role="status" className="empty:hidden">
        {message && message.tone !== "warn" ? (
          <Notice tone={message.tone} announce={false}>
            {message.text}
          </Notice>
        ) : null}
      </div>
      <div role="alert" className="empty:hidden">
        {message?.tone === "warn" ? (
          <Notice tone="warn" announce={false}>
            {message.text}
          </Notice>
        ) : null}
      </div>
    </>
  );
}
