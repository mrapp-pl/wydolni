import { useEffect, useState } from "react";
import { Platform, View } from "react-native";
import { router } from "expo-router";
import { APP_MODULES, defaultModules, toggleModule, type AppModule } from "@wydolni/core/app-modules";
import { isAllowedBirthYear } from "@wydolni/core/athlete";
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
import { space } from "@wydolni/ui-tokens";
import { t, type MessageKey } from "@wydolni/ui-tokens/i18n";
import { AccountsSoon, Choice, FormMessage, openDocument, Section, SwitchRow, TextButton } from "@/components/auth/parts";
import { AppText } from "@/components/ui/AppText";
import { LoadingState } from "@/components/ui/LoadingState";
import { ErrorText } from "@/components/ui/ErrorText";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Notice } from "@/components/ui/Notice";
import { Field } from "@/components/ui/Field";
import { Screen } from "@/components/ui/Screen";
import { useAccount } from "@/lib/account";
import { store } from "@/lib/data";
import { saveModules } from "@/lib/modules";
import { supabase } from "@/lib/supabase";

const USER_TYPES: UserType[] = ["runner", "lifestyle", "both"];
const GOALS: StartGoal[] = ["race", "run_regularly", "start_running", "lose_weight", "gain_weight", "maintain_weight", "get_fit"];
const PURPOSES = ["health_data", "nutrition_data"] as const;

const consentText = (purpose: (typeof PURPOSES)[number]): ConsentText => ({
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

/**
 * Onboarding po rejestracji: wiek 16+ (warunek RLS), typ użytkownika, cel, osobne zgody z art. 9 i akceptacja
 * Dokumentów (puste pole; zapis wersji i hasha). Tu wraca też konto po zmianie wersji Dokumentów.
 */
export default function WelcomeScreen() {
  const account = useAccount();
  const [loaded, setLoaded] = useState(false);
  const [birthYear, setBirthYear] = useState("");
  const [ageConfirmed, setAgeConfirmed] = useState(false);
  const [userType, setUserType] = useState<UserType | null>(null);
  const [goal, setGoal] = useState<StartGoal | null>(null);
  // null = bez własnego wyboru: pokazujemy podpowiedź z typu konta (siłownia i podopieczni wyłączone).
  const [pickedModules, setPickedModules] = useState<AppModule[] | null>(null);
  const shownModules = pickedModules ?? defaultModules(userType);
  const [consents, setConsents] = useState({ health_data: false, nutrition_data: false });
  const [pendingDocs, setPendingDocs] = useState<readonly LegalDocument[]>(RECORDED_DOCUMENTS);
  const [docsAccepted, setDocsAccepted] = useState(false);
  const [returning, setReturning] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (account.status === "signedOut") router.replace("/logowanie");
    if (account.status !== "signedIn") return;
    let alive = true;
    // Brak odczytu akceptacji (np. sieć) = pole dla wszystkich dokumentów; podwójny wpis dowodu nie szkodzi.
    const pending = supabase ? pendingAcceptances(supabase).catch(() => RECORDED_DOCUMENTS) : Promise.resolve(RECORDED_DOCUMENTS);
    Promise.all([createProfileRepo(store).get(), pending])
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
  }, [account.status]);

  async function submit() {
    const year = Number(birthYear.trim());
    const next: Errors = {};
    if (!/^\d{4}$/.test(birthYear.trim()) || !isAllowedBirthYear(year, Number(todayLocal().slice(0, 4)))) {
      next.birthYear = t("auth.register.errors.birthYear");
    }
    if (!ageConfirmed) next.age = t("auth.register.errors.age");
    if (!userType) next.type = t("auth.onboarding.type.error");
    if (pendingDocs.length > 0 && !docsAccepted) next.documents = t("auth.onboarding.docs.acceptError");
    setErrors(next);
    if (Object.keys(next).length > 0 || !userType || !supabase) return;
    setBusy(true);
    setFailed(false);
    try {
      await createProfileRepo(store).save({ birthYear: year, ageConfirmed: true, userType, startGoal: goal });
      await saveModules(shownModules);
      await recordAcceptances(supabase, pendingDocs);
      setPendingDocs([]);
      for (const purpose of PURPOSES) {
        if (consents[purpose]) await recordConsent(supabase, consentText(purpose), true, Platform.OS === "ios" ? "ios" : "android");
      }
      router.replace("/");
    } catch {
      setFailed(true);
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
  if (account.status !== "signedIn" || !loaded) {
    return (
      <Screen>
        <LoadingState />
      </Screen>
    );
  }

  return (
    <Screen keyboardShouldPersistTaps="handled">
      {returning ? (
        <Notice>
          <AppText>{t("auth.onboarding.docs.updated")}</AppText>
        </Notice>
      ) : null}
      <AppText tone="muted">{t("auth.onboarding.lead")}</AppText>
      <Card>
        <Section title={t("auth.onboarding.age.title")} lead={t("auth.onboarding.age.lead")}>
          <Field
            label={t("auth.fields.birthYear")}
            value={birthYear}
            onChangeText={setBirthYear}
            error={errors.birthYear}
            keyboardType="number-pad"
            maxLength={4}
            numeric
          />
          <SwitchRow label={t("auth.register.ageLabel")} value={ageConfirmed} onChange={setAgeConfirmed} error={errors.age} />
        </Section>
      </Card>
      <Card>
        <Section title={t("auth.onboarding.type.title")}>
          <View accessibilityRole="radiogroup" accessibilityLabel={t("auth.onboarding.type.title")} style={{ gap: space.sm }}>
            {USER_TYPES.map((type) => (
              <Choice
                key={type}
                selected={userType === type}
                label={t(`auth.onboarding.type.${type}.label` as MessageKey)}
                hint={t(`auth.onboarding.type.${type}.hint` as MessageKey)}
                onPress={() => setUserType(type)}
              />
            ))}
          </View>
          {errors.type ? (
            <ErrorText>{errors.type}</ErrorText>
          ) : null}
        </Section>
      </Card>
      <Card>
        <Section title={t("settings.modulesChoice.title")} lead={t("settings.modulesChoice.lead")}>
          <View style={{ gap: space.xs }}>
            {APP_MODULES.map((module) => (
              <View key={module}>
                <SwitchRow
                  label={t(MODULE_LABELS[module].label)}
                  value={shownModules.includes(module)}
                  onChange={(on) => setPickedModules(toggleModule(shownModules, module, on))}
                />
                <AppText variant="caption" tone="muted">
                  {t(MODULE_LABELS[module].hint)}
                </AppText>
              </View>
            ))}
          </View>
        </Section>
      </Card>
      <Card>
        <Section title={t("auth.onboarding.goal.title")} lead={t("auth.onboarding.goal.lead")}>
          <View accessibilityRole="radiogroup" accessibilityLabel={t("auth.onboarding.goal.title")} style={{ gap: space.sm }}>
            {GOALS.map((option) => (
              <Choice
                key={option}
                selected={goal === option}
                label={t(`auth.onboarding.goal.options.${option}` as MessageKey)}
                onPress={() => setGoal(option)}
              />
            ))}
            <Choice selected={goal === null} label={t("auth.onboarding.goal.none")} onPress={() => setGoal(null)} />
          </View>
        </Section>
      </Card>
      <Card>
        <Section title={t("auth.onboarding.consents.title")} lead={t("auth.onboarding.consents.lead")}>
          {PURPOSES.map((purpose) => (
            <View key={purpose} style={{ gap: space.xs }}>
              <SwitchRow
                label={t(purpose === "health_data" ? "auth.onboarding.consents.health.label" : "auth.onboarding.consents.nutrition.label")}
                value={consents[purpose]}
                onChange={(value) => setConsents((c) => ({ ...c, [purpose]: value }))}
              />
              <AppText variant="caption" tone="muted">
                {consentText(purpose).text}
              </AppText>
            </View>
          ))}
        </Section>
      </Card>
      <Card>
        <Section title={t("auth.onboarding.docs.title")} lead={t("auth.onboarding.docs.lead")}>
          <TextButton label={t("auth.onboarding.docs.terms")} onPress={() => void openDocument("/regulamin")} />
          <TextButton label={t("auth.onboarding.docs.community")} onPress={() => void openDocument("/zasady-spolecznosci")} />
          <TextButton label={t("auth.onboarding.docs.privacy")} onPress={() => void openDocument("/prywatnosc")} />
          <TextButton label={t("auth.onboarding.docs.disclaimers")} onPress={() => void openDocument("/zastrzezenia")} />
          {pendingDocs.length > 0 ? (
            <SwitchRow label={t("auth.onboarding.docs.acceptLabel")} value={docsAccepted} onChange={setDocsAccepted} error={errors.documents} />
          ) : null}
        </Section>
      </Card>
      {failed ? <FormMessage message={{ tone: "bad", text: t("auth.onboarding.error") }} /> : null}
      <Button label={busy ? t("auth.onboarding.saving") : t("auth.onboarding.submit")} onPress={submit} disabled={busy} />
    </Screen>
  );
}
