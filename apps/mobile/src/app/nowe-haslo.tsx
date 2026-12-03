import { useState } from "react";
import { router } from "expo-router";
import { passwordProblem } from "@wydolni/core/account";
import { t } from "@wydolni/ui-tokens/i18n";
import { AccountsSoon, FormMessage, TextButton, type Message } from "@/components/auth/parts";
import { AppText } from "@/components/ui/AppText";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Field } from "@/components/ui/Field";
import { Screen } from "@/components/ui/Screen";
import { useAccount } from "@/lib/account";
import { supabase } from "@/lib/supabase";

/** Nowe hasło po linku z e-maila (sesję ustawia ekran auth/callback). */
export default function NewPasswordScreen() {
  const account = useAccount();
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | undefined>();
  const [message, setMessage] = useState<Message>(null);
  const [busy, setBusy] = useState(false);

  if (!supabase || account.status === "disabled") {
    return (
      <Screen>
        <AccountsSoon />
      </Screen>
    );
  }
  const client = supabase;

  async function submit() {
    if (busy || account.status !== "signedIn") return;
    if (passwordProblem(password)) {
      setError(t("auth.register.errors.password"));
      return;
    }
    setError(undefined);
    setBusy(true);
    try {
      const { error: failure } = await client.auth.updateUser({ password });
      if (failure) setMessage({ tone: "bad", text: t("auth.newPassword.error") });
      else {
        setMessage({ tone: "ok", text: t("auth.newPassword.done") });
        router.replace("/");
      }
    } finally {
      setBusy(false);
    }
  }

  if (account.status === "signedOut") {
    return (
      <Screen>
        <FormMessage message={{ tone: "bad", text: t("auth.newPassword.noSession") }} />
        <TextButton label={t("auth.reset.submit")} onPress={() => router.replace("/reset-hasla")} />
      </Screen>
    );
  }

  return (
    <Screen keyboardShouldPersistTaps="handled">
      <AppText tone="muted">{t("auth.newPassword.lead")}</AppText>
      <Card>
        <Field
          label={t("auth.fields.newPassword")}
          value={password}
          onChangeText={setPassword}
          hint={t("auth.fields.passwordHint")}
          error={error}
          reveal
          autoComplete="new-password"
          textContentType="newPassword"
          returnKeyType="go"
          onSubmitEditing={() => void submit()}
        />
        <FormMessage message={message} />
        <Button label={t("auth.newPassword.submit")} onPress={submit} disabled={busy || account.status !== "signedIn"} />
      </Card>
    </Screen>
  );
}
