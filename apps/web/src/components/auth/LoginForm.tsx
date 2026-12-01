"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { isEmail, normalizeEmail, safeRedirectPath } from "@wydolni/core/account";
import { t } from "@wydolni/ui-tokens/i18n";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { siteOrigin, useAccount } from "@/lib/account";
import { loadBrowserClient } from "@/lib/supabase/client-lazy";
import { AuthMessage, TextLink } from "./AuthCard";
import { CheckInbox } from "./CheckInbox";

type Mode = "password" | "magic";
type Message = { tone: "ok" | "warn"; text: string } | null;

/**
 * Logowanie: e-mail + hasło albo link z e-maila (magic link). Apple/Google tylko z włączoną flagą.
 * Po zalogowaniu wraca tam, skąd panel odesłał (?dalej=/app/…), inaczej na /app.
 * localMode = panel działa też bez konta (link „Korzystaj bez konta”); bez niego — informacja o zaproszeniach.
 */
export function LoginForm({
  providers,
  registration,
  localMode,
}: {
  providers: ("apple" | "google")[];
  registration: boolean;
  localMode: boolean;
}) {
  const router = useRouter();
  const params = useSearchParams();
  const account = useAccount();
  const [mode, setMode] = useState<Mode>("password");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [emailError, setEmailError] = useState<string | undefined>();
  const [passwordError, setPasswordError] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [message, setMessage] = useState<Message>(params.get("blad") === "link" ? { tone: "warn", text: t("auth.login.linkError") } : null);
  const destination = safeRedirectPath(params.get("dalej"));

  // Już zalogowany (np. powrót przyciskiem „wstecz”) — prosto do panelu.
  useEffect(() => {
    if (account.status === "signedIn") router.replace(destination);
  }, [account.status, router, destination]);

  /** Link logowania; false przy limicie wysyłek (komunikat w `message`). Ten sam wynik, gdy konta nie ma (bez wyroczni kont). */
  async function sendMagic(client: NonNullable<Awaited<ReturnType<typeof loadBrowserClient>>>): Promise<boolean> {
    // shouldCreateUser: false — link logowania nie zakłada konta (rejestracja ma własną bramkę).
    const { error } = await client.auth.signInWithOtp({
      email: normalizeEmail(email),
      options: { shouldCreateUser: false, emailRedirectTo: `${siteOrigin()}/auth/callback?next=${encodeURIComponent(destination)}` },
    });
    if (error?.status === 429) {
      setMessage({ tone: "warn", text: t("auth.login.rateLimited") });
      return false;
    }
    return true;
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    const client = await loadBrowserClient();
    if (!client) return;
    const emailInvalid = !isEmail(email);
    const passwordMissing = mode === "password" && password.length === 0;
    setEmailError(emailInvalid ? t("auth.register.errors.email") : undefined);
    setPasswordError(passwordMissing ? t("auth.login.errors.password") : undefined);
    if (emailInvalid || passwordMissing) return;
    setBusy(true);
    setMessage(null);
    try {
      if (mode === "magic") {
        if (await sendMagic(client)) setSentTo(normalizeEmail(email));
        return;
      }
      const { error } = await client.auth.signInWithPassword({ email: normalizeEmail(email), password });
      if (error) {
        setMessage({ tone: "warn", text: error.status === 429 ? t("auth.login.rateLimited") : t("auth.login.error") });
        return;
      }
      router.push(destination);
    } catch {
      setMessage({ tone: "warn", text: t("auth.login.error") });
    } finally {
      setBusy(false);
    }
  }

  async function oauth(provider: "apple" | "google") {
    const client = await loadBrowserClient();
    if (!client || busy) return;
    setBusy(true);
    setMessage(null);
    try {
      const { error } = await client.auth.signInWithOAuth({
        provider,
        options: { redirectTo: `${siteOrigin()}/auth/callback?next=${encodeURIComponent(destination)}` },
      });
      if (error) throw error;
      // Sukces = przeglądarka przechodzi do dostawcy; przyciski zostają nieaktywne do czasu przekierowania.
    } catch {
      setMessage({ tone: "warn", text: t("auth.login.oauthError") });
      setBusy(false);
    }
  }

  if (sentTo) {
    return (
      <CheckInbox
        message={t("auth.login.magicSent", { email: sentTo })}
        onChangeAddress={() => setSentTo(null)}
        onResend={async () => {
          const client = await loadBrowserClient();
          if (client) await sendMagic(client);
        }}
      />
    );
  }

  return (
    <>
      <form className="flex flex-col gap-4" onSubmit={submit} noValidate>
        <Field
          label={t("auth.fields.email")}
          type="email"
          name="email"
          autoComplete="email"
          required
          marker="required"
          value={email}
          error={emailError}
          onChange={(e) => setEmail(e.target.value)}
        />
        {mode === "password" ? (
          <Field
            label={t("auth.fields.password")}
            type="password"
            reveal
            name="password"
            autoComplete="current-password"
            required
            marker="required"
            value={password}
            error={passwordError}
            onChange={(e) => {
              setPassword(e.target.value);
              setPasswordError(undefined);
            }}
          />
        ) : null}
        <AuthMessage message={message} />
        <Button type="submit" disabled={busy}>
          {mode === "password" ? t("auth.login.submit") : t("auth.login.magicSubmit")}
        </Button>
        <div className="flex flex-wrap items-center justify-between gap-2 text-md">
          <Button variant="ghost" className="-ml-4" onClick={() => setMode(mode === "password" ? "magic" : "password")}>
            {mode === "password" ? t("auth.login.magicToggle") : t("auth.login.passwordToggle")}
          </Button>
          <TextLink href="/logowanie/reset">{t("auth.login.forgot")}</TextLink>
        </div>
      </form>

      {providers.length > 0 ? (
        <div className="flex flex-col gap-3 border-t border-line pt-5">
          {providers.map((provider) => (
            <Button key={provider} variant="secondary" disabled={busy} onClick={() => oauth(provider)}>
              {t(provider === "apple" ? "auth.login.apple" : "auth.login.google")}
            </Button>
          ))}
        </div>
      ) : null}

      <div className="flex flex-col gap-3 border-t border-line pt-5 text-md text-muted">
        {registration ? (
          <p>
            {t("auth.login.noAccount")} <TextLink href="/rejestracja">{t("auth.login.register")}</TextLink>
          </p>
        ) : null}
        {localMode ? (
          <ButtonLink href="/app" variant="secondary" className="self-start">
            {t("auth.login.withoutAccount")}
          </ButtonLink>
        ) : (
          <p>{t("auth.login.inviteOnly")}</p>
        )}
      </div>
    </>
  );
}
