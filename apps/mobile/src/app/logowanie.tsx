import { useEffect, useRef, useState } from "react";
import { TextInput } from "react-native";
import type { ComponentRef } from "react";
import { router } from "expo-router";
import * as Linking from "expo-linking";
import * as WebBrowser from "expo-web-browser";
import { isEmail, normalizeEmail } from "@wydolni/core/account";
import { t } from "@wydolni/ui-tokens/i18n";
import { AccountsSoon, FormMessage, TextButton, type Message } from "@/components/auth/parts";
import { AppText } from "@/components/ui/AppText";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Field } from "@/components/ui/Field";
import { Screen } from "@/components/ui/Screen";
import { useAccount } from "@/lib/account";
import { authRedirect, oauthProviders, registrationEnabled, supabase } from "@/lib/supabase";

/** Logowanie: e-mail + hasło albo link z e-maila (otwiera aplikację przez wydolni://auth/callback). */
export default function LoginScreen() {
  const account = useAccount();
  const [magic, setMagic] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [emailError, setEmailError] = useState<string | undefined>();
  const [passwordError, setPasswordError] = useState<string | undefined>();
  const [message, setMessage] = useState<Message>(null);
  const [busy, setBusy] = useState(false);
  const passwordRef = useRef<ComponentRef<typeof TextInput>>(null);

  useEffect(() => {
    if (account.status === "signedIn") router.replace("/");
  }, [account.status]);

  async function submit() {
    if (!supabase || busy) return;
    if (!isEmail(email)) {
      setEmailError(t("auth.register.errors.email"));
      return;
    }
    setEmailError(undefined);
    if (!magic && password.length === 0) {
      setPasswordError(t("auth.login.errors.password"));
      return;
    }
    setPasswordError(undefined);
    setMessage(null);
    setBusy(true);
    try {
      if (magic) {
        // Link logowania nie zakłada konta (rejestracja ma własną bramkę).
        const { error } = await supabase.auth.signInWithOtp({
          email: normalizeEmail(email),
          options: { shouldCreateUser: false, emailRedirectTo: authRedirect() },
        });
        setMessage(
          error?.status === 429
            ? { tone: "bad", text: t("auth.login.rateLimited") }
            : { tone: "ok", text: t("auth.login.magicSent", { email: normalizeEmail(email) }) },
        );
        return;
      }
      const { error } = await supabase.auth.signInWithPassword({ email: normalizeEmail(email), password });
      if (error) setMessage({ tone: "bad", text: error.status === 429 ? t("auth.login.rateLimited") : t("auth.login.error") });
    } catch {
      setMessage({ tone: "bad", text: t("auth.login.error") });
    } finally {
      setBusy(false);
    }
  }

  async function oauth(provider: "apple" | "google") {
    if (!supabase || busy) return;
    setBusy(true);
    setMessage(null);
    try {
      const redirectTo = authRedirect();
      const { data, error } = await supabase.auth.signInWithOAuth({ provider, options: { redirectTo, skipBrowserRedirect: true } });
      if (error || !data.url) return setMessage({ tone: "bad", text: t("auth.login.oauthError") });
      const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
      if (result.type !== "success") return;
      const code = Linking.parse(result.url).queryParams?.code;
      if (typeof code === "string") {
        const { error: failure } = await supabase.auth.exchangeCodeForSession(code);
        if (failure) setMessage({ tone: "bad", text: t("auth.login.linkError") });
      }
    } catch {
      setMessage({ tone: "bad", text: t("auth.login.oauthError") });
    } finally {
      setBusy(false);
    }
  }

  if (account.status === "disabled") {
    return (
      <Screen>
        <AccountsSoon />
      </Screen>
    );
  }

  return (
    <Screen keyboardShouldPersistTaps="handled">
      <AppText tone="muted">{t("auth.login.lead")}</AppText>
      <Card>
        <Field
          label={t("auth.fields.email")}
          value={email}
          onChangeText={setEmail}
          error={emailError}
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="email"
          textContentType="emailAddress"
          returnKeyType={magic ? "go" : "next"}
          submitBehavior={magic ? "blurAndSubmit" : "submit"}
          onSubmitEditing={magic ? () => void submit() : () => passwordRef.current?.focus()}
        />
        {!magic ? (
          <Field
            label={t("auth.fields.password")}
            value={password}
            onChangeText={setPassword}
            error={passwordError}
            reveal
            autoComplete="current-password"
            textContentType="password"
            inputRef={passwordRef}
            returnKeyType="go"
            onSubmitEditing={() => void submit()}
          />
        ) : null}
        <FormMessage message={message} />
        <Button label={magic ? t("auth.login.magicSubmit") : t("auth.login.submit")} onPress={submit} disabled={busy} />
        <TextButton label={magic ? t("auth.login.passwordToggle") : t("auth.login.magicToggle")} onPress={() => setMagic(!magic)} />
        <TextButton label={t("auth.login.forgot")} onPress={() => router.push("/reset-hasla")} />
      </Card>
      {oauthProviders.length > 0 ? (
        <Card>
          {oauthProviders.map((provider) => (
            <Button
              key={provider}
              variant="secondary"
              label={t(provider === "apple" ? "auth.login.apple" : "auth.login.google")}
              onPress={() => void oauth(provider)}
              disabled={busy}
            />
          ))}
        </Card>
      ) : null}
      {registrationEnabled ? (
        <TextButton label={`${t("auth.login.noAccount")} ${t("auth.login.register")}`} onPress={() => router.push("/rejestracja")} />
      ) : null}
      <Button variant="secondary" label={t("auth.login.withoutAccount")} onPress={() => router.navigate("/")} />
    </Screen>
  );
}
