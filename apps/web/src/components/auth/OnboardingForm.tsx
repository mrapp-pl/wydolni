"use client";

import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ErrorSummary, InlineError, useFocusFirstError } from "@/components/ui/FormErrors";
import { APP_MODULES, defaultModules, toggleModule, type AppModule } from "@wydolni/core";
import { birthYearProblem, safeRedirectPath } from "@wydolni/core/account";
import { todayLocal } from "@wydolni/core/calendar";
import { RECORDED_DOCUMENTS, type LegalDocument } from "@wydolni/core/legal-documents";
import {
  ONBOARDING_CONSENT_VERSION,
  onboardingComplete,
  pendingAcceptances,
  recordAcceptances,
  recordConsent,
  type ConsentText,
} from "@wydolni/data/account-remote";
import { createProfileRepo, type StartGoal, type UserType } from "@wydolni/data/profile";
import { t, type MessageKey } from "@wydolni/ui-tokens/i18n";
import { Checkbox, Loading } from "@/components/plan/ui";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { saveModules } from "@/lib/modules";
import { useAccount } from "@/lib/account";
import { getStore } from "@/lib/data";
import { browserClient } from "@/lib/supabase/client";
import { TextLink } from "./AuthCard";
import { Notice } from "@/components/ui/Notice";

const USER_TYPES: UserType[] = ["runner", "lifestyle", "both"];
const GOALS: StartGoal[] = ["race", "run_regularly", "start_running", "lose_weight", "gain_weight", "maintain_weight", "get_fit"];

const consentText = (purpose: "health_data" | "nutrition_data"): ConsentText => ({
  purpose,
  version: ONBOARDING_CONSENT_VERSION,
  text: t(purpose === "health_data" ? "auth.onboarding.consents.health.text" : "auth.onboarding.consents.nutrition.text"),
});

const MODULE_LABELS: Record<AppModule, { label: MessageKey; hint: MessageKey }> = {
  running: { label: "settings.modulesChoice.running", hint: "settings.modulesChoice.runningHint" },
  nutrition: { label: "settings.modulesChoice.nutrition", hint: "settings.modulesChoice.nutritionHint" },
  strength: { label: "settings.modulesChoice.strength", hint: "settings.modulesChoice.strengthHint" },
  coach: { label: "settings.modulesChoice.coach", hint: "settings.modulesChoice.coachHint" },
};

type Errors = Partial<Record<"birthYear" | "age" | "type" | "documents", string>>;

/** Liczba sekcji formularza; zapowiedź „Sześć krótkich kroków” w tekstach musi się z nią zgadzać (test). */
export const ONBOARDING_STEPS = 6;

function Section({ step, title, lead, children }: { step: number; title: string; lead?: string; children: ReactNode }) {
  return (
    <fieldset className="flex flex-col gap-3 border-t border-line pt-5 first:border-t-0 first:pt-0">
      <legend className="contents">
        <span className="text-sm text-muted">{t("auth.onboarding.step", { n: step, total: ONBOARDING_STEPS })}</span>
        <span className="text-lg font-semibold text-ink">{title}</span>
      </legend>
      {lead ? <p className="text-md text-muted">{lead}</p> : null}
      {children}
    </fieldset>
  );
}

/** Wybór jednej opcji jako lista dużych pól (etykieta + podpowiedź); zaznaczenie widać obrysem i kropką, nie tylko kolorem. */
function Choice({ name, checked, label, hint, onChange }: { name: string; checked: boolean; label: string; hint?: string; onChange: () => void }) {
  return (
    <label
      className={[
        "flex min-h-10 pointer-coarse:min-h-11 cursor-pointer items-start gap-3 rounded-control border px-3 py-3",
        checked ? "border-ink bg-lane" : "border-line",
      ].join(" ")}
    >
      <input type="radio" name={name} checked={checked} onChange={onChange} className="mt-1 size-5 shrink-0 accent-[var(--accent)]" />
      <span className="flex flex-col">
        <span className="text-md font-semibold text-ink">{label}</span>
        {hint ? <span className="text-sm text-muted">{hint}</span> : null}
      </span>
    </label>
  );
}

/**
 * Onboarding po rejestracji: wiek 16+ (warunek RLS), typ użytkownika, cel (opcjonalnie), osobne zgody z art. 9
 * i akceptacja Dokumentów (puste pole; zapis wersji i hasha). Tu wraca też konto po zmianie wersji Dokumentów.
 * Po zapisie: `?dalej=` (tylko ścieżka w serwisie, np. strona zaproszenia trenera), inaczej /app.
 */
export function OnboardingForm() {
  const router = useRouter();
  const destination = safeRedirectPath(useSearchParams().get("dalej"));
  const account = useAccount();
  const [loaded, setLoaded] = useState(false);
  const [birthYear, setBirthYear] = useState("");
  const [ageConfirmed, setAgeConfirmed] = useState(false);
  const [userType, setUserType] = useState<UserType | null>(null);
  // null = jeszcze bez własnego wyboru: pokazujemy podpowiedź z typu konta (siłownia i podopieczni wyłączone).
  const [pickedModules, setPickedModules] = useState<AppModule[] | null>(null);
  const shownModules = pickedModules ?? defaultModules(userType);
  const [goal, setGoal] = useState<StartGoal | null>(null);
  const [consents, setConsents] = useState({ health_data: false, nutrition_data: false });
  const [pendingDocs, setPendingDocs] = useState<readonly LegalDocument[]>(RECORDED_DOCUMENTS);
  const [docsAccepted, setDocsAccepted] = useState(false);
  const [returning, setReturning] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const errorCount = Object.keys(errors).length;
  const { ref: formRef, attempt } = useFocusFirstError(errorCount);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (account.status === "signedOut") router.replace("/logowanie");
    if (account.status !== "signedIn") return;
    let alive = true;
    const client = browserClient();
    // Brak odczytu akceptacji (np. sieć) = pokazujemy pole dla wszystkich dokumentów; podwójny wpis dowodu nie szkodzi.
    const pending = client ? pendingAcceptances(client).catch(() => RECORDED_DOCUMENTS) : Promise.resolve(RECORDED_DOCUMENTS);
    Promise.all([createProfileRepo(getStore()).get(), pending])
      .then(
        ([profile, docs]) => {
          if (!alive) return;
          if (profile?.birth_year) setBirthYear(String(profile.birth_year));
          setAgeConfirmed(Boolean(profile?.age_confirmed_at));
          setUserType(profile?.user_type ?? null);
          setGoal(profile?.start_goal ?? null);
          setReturning(onboardingComplete(profile) && docs.length > 0);
          setPendingDocs(docs);
          setLoaded(true);
        },
        () => {
          if (alive) setLoaded(true);
        },
      );
    return () => {
      alive = false;
    };
  }, [account.status, router]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const year = Number(birthYear.trim());
    const next: Errors = {};
    const yearProblem = birthYearProblem(birthYear, Number(todayLocal().slice(0, 4)));
    if (yearProblem) {
      next.birthYear = t(yearProblem === "format" ? "auth.register.errors.birthYearFormat" : "auth.register.errors.birthYear");
    }
    if (!ageConfirmed) next.age = t("auth.register.errors.age");
    if (!userType) next.type = t("auth.onboarding.type.error");
    if (pendingDocs.length > 0 && !docsAccepted) next.documents = t("auth.onboarding.docs.acceptError");
    setErrors(next);
    if (Object.keys(next).length > 0 || !userType) {
      attempt();
      return;
    }

    const client = browserClient();
    if (!client) return;
    setBusy(true);
    setFailed(false);
    try {
      await createProfileRepo(getStore()).save({ birthYear: year, ageConfirmed: true, userType, startGoal: goal });
      await recordAcceptances(client, pendingDocs);
      setPendingDocs([]);
      for (const purpose of ["health_data", "nutrition_data"] as const) {
        if (consents[purpose]) await recordConsent(client, consentText(purpose), true, "web");
      }
      await saveModules(shownModules);
      router.push(destination);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  if (account.status !== "signedIn" || !loaded) return <Loading text={t("common.loading")} />;

  return (
    <form ref={formRef} className="flex flex-col gap-5" onSubmit={submit} noValidate>
      {returning ? <Notice tone="info">{t("auth.onboarding.docs.updated")}</Notice> : null}
      <Section step={1} title={t("auth.onboarding.age.title")} lead={t("auth.onboarding.age.lead")}>
        <Field
          label={t("auth.fields.birthYear")}
          inputMode="numeric"
          autoComplete="bday-year"
          maxLength={4}
          numeric
          value={birthYear}
          error={errors.birthYear}
          onChange={(e) => setBirthYear(e.target.value)}
        />
        <Checkbox label={t("auth.register.ageLabel")} checked={ageConfirmed} error={errors.age} onChange={(e) => setAgeConfirmed(e.target.checked)} />
      </Section>

      <Section step={2} title={t("auth.onboarding.type.title")}>
        <div className="flex flex-col gap-2" data-testid="user-type" data-invalid={errors.type ? "true" : undefined} tabIndex={errors.type ? -1 : undefined}>
          {USER_TYPES.map((type) => (
            <Choice
              key={type}
              name="userType"
              checked={userType === type}
              label={t(`auth.onboarding.type.${type}.label` as MessageKey)}
              hint={t(`auth.onboarding.type.${type}.hint` as MessageKey)}
              onChange={() => setUserType(type)}
            />
          ))}
        </div>
        {errors.type ? <InlineError>{errors.type}</InlineError> : null}
      </Section>

      <Section step={3} title={t("auth.onboarding.modules.title")} lead={t("auth.onboarding.modules.lead")}>
        <ul className="flex flex-col">
          {APP_MODULES.map((module) => (
            <li key={module} className="border-t border-line first:border-t-0">
              <label className="flex min-h-14 cursor-pointer items-center gap-3 py-2">
                <input
                  type="checkbox"
                  className="size-6 accent-[var(--accent)]"
                  checked={shownModules.includes(module)}
                  onChange={(e) => setPickedModules(toggleModule(shownModules, module, e.target.checked))}
                />
                <span className="flex flex-col">
                  <span className="text-md font-medium text-ink">{t(MODULE_LABELS[module].label)}</span>
                  <span className="text-sm text-muted">{t(MODULE_LABELS[module].hint)}</span>
                </span>
              </label>
            </li>
          ))}
        </ul>
      </Section>

      <Section step={4} title={t("auth.onboarding.goal.title")} lead={t("auth.onboarding.goal.lead")}>
        <div className="grid gap-2 sm:grid-cols-2">
          {GOALS.map((option) => (
            <Choice
              key={option}
              name="goal"
              checked={goal === option}
              label={t(`auth.onboarding.goal.options.${option}` as MessageKey)}
              onChange={() => setGoal(option)}
            />
          ))}
          <Choice name="goal" checked={goal === null} label={t("auth.onboarding.goal.none")} onChange={() => setGoal(null)} />
        </div>
      </Section>

      <Section step={5} title={t("auth.onboarding.consents.title")} lead={t("auth.onboarding.consents.lead")}>
        {(["health_data", "nutrition_data"] as const).map((purpose) => {
          const key = purpose === "health_data" ? "health" : "nutrition";
          return (
            <div key={purpose} className="flex flex-col gap-1 rounded-control border border-line p-3">
              <Checkbox
                label={t(`auth.onboarding.consents.${key}.label` as MessageKey)}
                checked={consents[purpose]}
                onChange={(e) => setConsents((c) => ({ ...c, [purpose]: e.target.checked }))}
              />
              <p className="text-sm text-muted">{consentText(purpose).text}</p>
            </div>
          );
        })}
      </Section>

      <Section step={6} title={t("auth.onboarding.docs.title")}>
        <p className="text-md text-muted">
          {t("auth.onboarding.docs.lead")} <TextLink href="/regulamin">{t("auth.onboarding.docs.terms")}</TextLink>,{" "}
          <TextLink href="/zasady-spolecznosci">{t("auth.onboarding.docs.community")}</TextLink>,{" "}
          <TextLink href="/prywatnosc">{t("auth.onboarding.docs.privacy")}</TextLink>,{" "}
          <TextLink href="/zastrzezenia">{t("auth.onboarding.docs.disclaimers")}</TextLink>.
        </p>
        {pendingDocs.length > 0 ? (
          <Checkbox
            label={t("auth.onboarding.docs.acceptLabel")}
            checked={docsAccepted}
            error={errors.documents}
            onChange={(e) => setDocsAccepted(e.target.checked)}
          />
        ) : null}
      </Section>

      {failed ? (
        <div role="status">
          <Notice tone="warn">{t("auth.onboarding.error")}</Notice>
        </div>
      ) : null}
      <ErrorSummary count={errorCount} />
      <Button type="submit" disabled={busy}>
        {busy ? t("auth.onboarding.saving") : t("auth.onboarding.submit")}
      </Button>
    </form>
  );
}
