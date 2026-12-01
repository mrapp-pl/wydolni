"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { t } from "@wydolni/ui-tokens/i18n";
import { register, type RegisterState } from "@/app/(public)/rejestracja/actions";
import { Checkbox } from "@/components/plan/ui";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { AuthMessage, TextLink } from "./AuthCard";
import { CheckInbox } from "./CheckInbox";

const initial: RegisterState = { status: "idle" };

/** Formularz rejestracji: e-mail, hasło, rok urodzenia, oświadczenie 16+ i akceptacja dokumentów (linki F2-2). */
export function RegisterForm() {
  const [state, action, pending] = useActionState(register, initial);
  const errors = state.status === "error" ? state.errors : {};
  const formRef = useRef<HTMLFormElement>(null);

  // Po błędzie walidacji fokus w pierwszym polu z błędem (czytnik ekranu odczyta komunikat).
  useEffect(() => {
    if (state.status === "error") formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [state]);
  const [editing, setEditing] = useState(false);

  // Bez „Wyślij ponownie”: ponowna rejestracja wymaga hasła, więc literówkę poprawia się przez „Zmień adres”.
  if (state.status === "sent" && !editing) {
    return <CheckInbox message={t("auth.register.sent", { email: state.email })} onChangeAddress={() => setEditing(true)} />;
  }

  return (
    <form
      ref={formRef}
      action={(formData) => {
        setEditing(false);
        action(formData);
      }}
      className="flex flex-col gap-4" noValidate>
      <Field
        label={t("auth.fields.email")}
        type="email"
        name="email"
        autoComplete="email"
        defaultValue={state.status === "error" ? state.email : undefined}
        required
        marker="required"
        error={errors.email ? t("auth.register.errors.email") : undefined}
      />
      <Field
        label={t("auth.fields.password")}
        type="password"
        reveal
        name="password"
        autoComplete="new-password"
        required
        marker="required"
        hint={t("auth.fields.passwordHint")}
        error={errors.password ? t("auth.register.errors.password") : undefined}
      />
      <Field
        label={t("auth.fields.birthYear")}
        name="birthYear"
        inputMode="numeric"
        autoComplete="bday-year"
        maxLength={4}
        numeric
        required
        marker="required"
        hint={t("auth.fields.birthYearHint")}
        error={errors.birthYear ? t(errors.birthYear === "format" ? "auth.register.errors.birthYearFormat" : "auth.register.errors.birthYear") : undefined}
      />
      <Checkbox name="ageConfirmed" label={t("auth.register.ageLabel")} error={errors.age ? t("auth.register.errors.age") : undefined} />
      <p className="text-md text-muted">
        {t("auth.register.acceptPrefix")} <TextLink href="/regulamin">{t("auth.register.terms")}</TextLink>{" "}
        {t("auth.register.acceptJoin")} <TextLink href="/prywatnosc">{t("auth.register.privacy")}</TextLink>.
      </p>
      <AuthMessage
        message={
          errors.closed || errors.generic || errors.rateLimited
            ? {
                tone: "warn",
                text: errors.closed
                  ? t("auth.register.closed.lead")
                  : errors.rateLimited
                    ? t("auth.login.rateLimited")
                    : t("auth.register.errors.generic"),
              }
            : null
        }
      />
      <Button type="submit" loading={pending}>
        {t("auth.register.submit")}
      </Button>
      <p className="border-t border-line pt-5 text-md text-muted">
        {t("auth.register.hasAccount")} <TextLink href="/logowanie">{t("auth.login.submit")}</TextLink>
      </p>
    </form>
  );
}
