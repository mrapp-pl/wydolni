import { useRef, useState } from "react";
import { TextInput } from "react-native";
import type { ComponentRef } from "react";
import { router } from "expo-router";
import { validateRegistration, type RegistrationErrors } from "@wydolni/core/account";
import { todayLocal } from "@wydolni/core/calendar";
import { t } from "@wydolni/ui-tokens/i18n";
import { AccountsSoon, FormMessage, openDocument, SwitchRow, TextButton, type Message } from "@/components/auth/parts";
import { AppText } from "@/components/ui/AppText";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Field } from "@/components/ui/Field";
import { Screen } from "@/components/ui/Screen";
import { authRedirect, registrationEnabled, supabase } from "@/lib/supabase";

/**
 * Rejestracja: e-mail, hasło, rok urodzenia i oświadczenie 16+ (w metadanych konta — trigger zapisuje je w profilu).
 * Za flagą EXPO_PUBLIC_REGISTRATION_ENABLED; prawdziwą bramką jest wyłączona rejestracja w Supabase.
 */
export default function RegisterScreen() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [birthYear, setBirthYear] = useState("");
  const [ageConfirmed, setAgeConfirmed] = useState(false);
  const [errors, setErrors] = useState<RegistrationErrors>({});
  const [message, setMessage] = useState<Message>(null);
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const passwordRef = useRef<ComponentRef<typeof TextInput>>(null);
  const birthYearRef = useRef<ComponentRef<typeof TextInput>>(null);

  if (!supabase) {
    return (
      <Screen>
        <AccountsSoon />
      </Screen>
    );
  }
  if (!registrationEnabled) {
    return (
      <Screen>
        <Card>
          <AppText variant="title">{t("auth.register.closed.title")}</AppText>
          <AppText>{t("auth.register.closed.lead")}</AppText>
          <Button label={t("auth.soon.action")} onPress={() => router.navigate("/")} />
        </Card>
      </Screen>
    );
  }
  const client = supabase;

  async function submit() {
    if (busy) return;
    const parsed = validateRegistration({ email, password, birthYear, ageConfirmed }, Number(todayLocal().slice(0, 4)));
    if (!parsed.ok) {
      setErrors(parsed.errors);
      return;
    }
    setErrors({});
    setBusy(true);
    try {
      const { error } = await client.auth.signUp({
        email: parsed.value.email,
        password: parsed.value.password,
        options: {
          emailRedirectTo: authRedirect("witaj"),
          data: { birth_year: String(parsed.value.birthYear), age_confirmed: "true" },
        },
      });
      if (error) setMessage({ tone: "bad", text: error.status === 429 ? t("auth.login.rateLimited") : t("auth.register.errors.generic") });
      else {
        setSent(true);
        setMessage({ tone: "ok", text: t("auth.register.sent", { email: parsed.value.email }) });
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen keyboardShouldPersistTaps="handled">
      <AppText tone="muted">{t("auth.register.lead")}</AppText>
      <Card>
        {sent ? (
          <FormMessage message={message} />
        ) : (
          <>
            <Field
              label={t("auth.fields.email")}
              value={email}
              onChangeText={setEmail}
              error={errors.email ? t("auth.register.errors.email") : undefined}
              keyboardType="email-address"
              autoCapitalize="none"
              autoComplete="email"
              textContentType="emailAddress"
              returnKeyType="next"
              submitBehavior="submit"
              onSubmitEditing={() => passwordRef.current?.focus()}
            />
            <Field
              label={t("auth.fields.password")}
              value={password}
              onChangeText={setPassword}
              hint={t("auth.fields.passwordHint")}
              error={errors.password ? t("auth.register.errors.password") : undefined}
              reveal
              autoComplete="new-password"
              textContentType="newPassword"
              inputRef={passwordRef}
              returnKeyType="next"
              submitBehavior="submit"
              onSubmitEditing={() => birthYearRef.current?.focus()}
            />
            <Field
              label={t("auth.fields.birthYear")}
              value={birthYear}
              onChangeText={setBirthYear}
              hint={t("auth.fields.birthYearHint")}
              error={errors.birthYear ? t(errors.birthYear === "format" ? "auth.register.errors.birthYearFormat" : "auth.register.errors.birthYear") : undefined}
              keyboardType="number-pad"
              maxLength={4}
              numeric
              inputRef={birthYearRef}
              returnKeyType="done"
              onSubmitEditing={() => void submit()}
            />
            <SwitchRow
              label={t("auth.register.ageLabel")}
              value={ageConfirmed}
              onChange={setAgeConfirmed}
              error={errors.age ? t("auth.register.errors.age") : undefined}
            />
            <AppText tone="muted">
              {t("auth.register.acceptPrefix")} {t("auth.register.terms")} {t("auth.register.acceptJoin")} {t("auth.register.privacy")}.
            </AppText>
            <TextButton label={t("auth.register.terms")} onPress={() => void openDocument("/regulamin")} />
            <TextButton label={t("auth.register.privacy")} onPress={() => void openDocument("/prywatnosc")} />
            <FormMessage message={message} />
            <Button label={t("auth.register.submit")} onPress={submit} disabled={busy} />
          </>
        )}
      </Card>
      <TextButton label={`${t("auth.register.hasAccount")} ${t("auth.login.submit")}`} onPress={() => router.replace("/logowanie")} />
    </Screen>
  );
}
