"use client";

import { useActionState, useEffect, useRef } from "react";
import { t } from "@wydolni/ui-tokens/i18n";
import { createInvitedAccount, type InviteSignupState } from "@/app/app/zaproszenie/[token]/actions";
import { AuthMessage, TextLink } from "@/components/auth/AuthCard";
import { Checkbox } from "@/components/plan/ui";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { Notice } from "@/components/ui/Notice";

const initial: InviteSignupState = { status: "idle" };

/**
 * „Nie mam konta” na stronie zaproszenia: adres z zaproszenia (wpisany w całości — porównuje serwer), rok urodzenia
 * i oświadczenie 16+ jak w /witaj. Serwer wysyła e-mail z linkiem (bez hasła); konto powstaje po kliknięciu, a link
 * wraca na tę stronę. Potem „Sprawdź skrzynkę” z zamaskowanym adresem. `action` i `initialState` tylko do testów.
 */
export function InviteSignupForm({
  token,
  action: serverAction = createInvitedAccount,
  initialState = initial,
}: {
  token: string;
  action?: (previous: InviteSignupState, form: FormData) => Promise<InviteSignupState>;
  initialState?: InviteSignupState;
}) {
  const [state, action, pending] = useActionState(serverAction, initialState);
  const errors = state.status === "error" ? state.errors : {};
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.status === "error") formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [state]);

  if (state.status === "sent") {
    return (
      <div className="flex flex-col gap-2">
        <Notice tone="ok" title={t("coachInvite.accept.create.sentTitle")}>
          {t("coachInvite.accept.create.sent", { email: state.emailMasked })}
        </Notice>
        <p className="text-sm text-muted">{t("coachInvite.accept.create.sentHint")}</p>
      </div>
    );
  }

  const emailError = errors.email
    ? t("auth.register.errors.email")
    : errors.mismatch
      ? t("coachInvite.accept.create.errors.mismatch")
      : undefined;
  const generalKey = errors.exists
    ? "coachInvite.accept.create.errors.exists"
    : errors.invalid
      ? "coachInvite.accept.create.errors.invalid"
      : errors.unavailable
        ? "coachInvite.accept.create.errors.unavailable"
        : errors.rateLimited
            ? "auth.login.rateLimited"
            : errors.generic
              ? "auth.register.errors.generic"
              : null;

  return (
    <form ref={formRef} action={action} className="flex flex-col gap-4" noValidate>
      <input type="hidden" name="token" value={token} />
      <Field
        label={t("coachInvite.accept.create.emailLabel")}
        hint={t("coachInvite.accept.create.emailHint")}
        type="email"
        name="email"
        autoComplete="email"
        defaultValue={state.status === "error" ? state.email : undefined}
        required
        marker="required"
        error={emailError}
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
      <AuthMessage message={generalKey ? { tone: "warn", text: t(generalKey) } : null} />
      <div>
        <Button type="submit" loading={pending}>
          {t("coachInvite.accept.create.submit")}
        </Button>
      </div>
    </form>
  );
}
