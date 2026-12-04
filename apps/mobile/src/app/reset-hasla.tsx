import { useState } from "react";
import { router } from "expo-router";
import { isEmail, normalizeEmail } from "@wydolni/core/account";
import { t } from "@wydolni/ui-tokens/i18n";
import { AccountsSoon, FormMessage, TextButton, type Message } from "@/components/auth/parts";
import { AppText } from "@/components/ui/AppText";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Field } from "@/components/ui/Field";
import { Screen } from "@/components/ui/Screen";
import { authRedirect, supabase } from "@/lib/supabase";

/** Link do zmiany hasła (ten sam komunikat, czy konto istnieje, czy nie). Link otwiera ekran „Nowe hasło”. */
export default function ResetPasswordScreen() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | undefined>();
  const [message, setMessage] = useState<Message>(null);
  const [busy, setBusy] = useState(false);

  if (!supabase) {
    return (
      <Screen>
        <AccountsSoon />
      </Screen>
    );
  }
  const client = supabase;

  async function submit() {
    if (busy) return;
    if (!isEmail(email)) {
      setError(t("auth.register.errors.email"));
      return;
    }
    setError(undefined);
    setBusy(true);
    try {
      const { error: failure } = await client.auth.resetPasswordForEmail(normalizeEmail(email), {
        redirectTo: authRedirect("nowe-haslo"),
      });
      setMessage(
        failure?.status === 429
          ? { tone: "bad", text: t("auth.login.rateLimited") }
          : { tone: "ok", text: t("auth.reset.sent", { email: normalizeEmail(email) }) },
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen keyboardShouldPersistTaps="handled">
      <AppText tone="muted">{t("auth.reset.lead")}</AppText>
      <Card>
        <Field
          label={t("auth.fields.email")}
          value={email}
          onChangeText={setEmail}
          error={error}
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="email"
          returnKeyType="go"
          onSubmitEditing={() => void submit()}
        />
        <FormMessage message={message} />
        <Button label={t("auth.reset.submit")} onPress={submit} disabled={busy} />
      </Card>
      <TextButton label={t("auth.reset.back")} onPress={() => router.back()} />
    </Screen>
  );
}
