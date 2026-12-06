"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { isEmail, normalizeEmail, passwordProblem } from "@wydolni/core/account";
import { t } from "@wydolni/ui-tokens/i18n";

import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { siteOrigin } from "@/lib/account";
import { loadBrowserClient } from "@/lib/supabase/client-lazy";
import { AuthMessage, TextLink } from "./AuthCard";
import { CheckInbox } from "./CheckInbox";
import { Notice } from "@/components/ui/Notice";

type Message = { tone: "ok" | "warn"; text: string } | null;

/** Prośba o link do zmiany hasła (ten sam komunikat, czy konto istnieje, czy nie). */
export function ResetRequestForm() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | undefined>();
  const [message, setMessage] = useState<Message>(null);
  const [busy, setBusy] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);

  /** Wysyła link; zwraca false przy limicie wysyłek (komunikat w `message`). */
  async function send(): Promise<boolean> {
    const client = await loadBrowserClient();
    if (!client) return false;
    const { error: failure } = await client.auth.resetPasswordForEmail(normalizeEmail(email), {
      redirectTo: `${siteOrigin()}/auth/callback?next=/logowanie/nowe-haslo`,
    });
    if (failure?.status === 429) {
      setMessage({ tone: "warn", text: t("auth.login.rateLimited") });
      return false;
    }
    setMessage(null);
    return true;
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!(await loadBrowserClient())) return;
    if (!isEmail(email)) {
      setError(t("auth.register.errors.email"));
      return;
    }
    setError(undefined);
    setBusy(true);
    try {
      if (await send()) setSentTo(normalizeEmail(email));
    } finally {
      setBusy(false);
    }
  }

  if (sentTo) {
    return (
      <CheckInbox
        message={t("auth.reset.sent", { email: sentTo })}
        onChangeAddress={() => setSentTo(null)}
        onResend={async () => {
          await send();
        }}
      />
    );
  }

  return (
    <form className="flex flex-col gap-4" onSubmit={submit} noValidate>
      <Field
        label={t("auth.fields.email")}
        type="email"
        autoComplete="email"
        required
        marker="required"
        value={email}
        error={error}
        onChange={(e) => setEmail(e.target.value)}
      />
      <AuthMessage message={message} />
      <Button type="submit" disabled={busy}>
        {t("auth.reset.submit")}
      </Button>
      <TextLink href="/logowanie">{t("auth.reset.back")}</TextLink>
    </form>
  );
}

/** Nowe hasło po linku z e-maila (sesja z /auth/callback). */
export function NewPasswordForm() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | undefined>();
  const [message, setMessage] = useState<Message>(null);
  const [hasSession, setHasSession] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    loadBrowserClient()
      .then((client) => (client ? client.auth.getSession() : null))
      .then(
        (result) => {
          if (alive && result) setHasSession(result.data.session !== null);
        },
        () => {
          if (alive) setHasSession(false);
        },
      );
    return () => {
      alive = false;
    };
  }, []);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const client = await loadBrowserClient();
    if (!client) return;
    if (passwordProblem(password)) {
      setError(t("auth.register.errors.password"));
      return;
    }
    setError(undefined);
    setBusy(true);
    try {
      const { error: failure } = await client.auth.updateUser({ password });
      if (failure) {
        setMessage({ tone: "warn", text: t("auth.newPassword.error") });
        return;
      }
      setMessage({ tone: "ok", text: t("auth.newPassword.done") });
      router.push("/app");
    } finally {
      setBusy(false);
    }
  }

  if (hasSession === false) {
    return (
      <div className="flex flex-col gap-4">
        <Notice tone="warn">{t("auth.newPassword.noSession")}</Notice>
        <TextLink href="/logowanie/reset">{t("auth.reset.submit")}</TextLink>
      </div>
    );
  }

  return (
    <form className="flex flex-col gap-4" onSubmit={submit} noValidate>
      <Field
        label={t("auth.fields.newPassword")}
        type="password"
        reveal
        autoComplete="new-password"
        required
        marker="required"
        hint={t("auth.fields.passwordHint")}
        value={password}
        error={error}
        onChange={(e) => setPassword(e.target.value)}
      />
      <AuthMessage message={message} />
      <Button type="submit" disabled={busy || hasSession === null}>
        {t("auth.newPassword.submit")}
      </Button>
    </form>
  );
}
