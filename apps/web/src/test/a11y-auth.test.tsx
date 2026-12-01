import type { ReactElement } from "react";
import { describe, expect, it, vi } from "vitest";
import { seriousViolations } from "./axe";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push() {}, replace() {}, refresh() {} }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/",
}));
vi.mock("@/app/(public)/rejestracja/actions", () => ({ register: async () => ({ status: "idle" }) }));

import { CheckInbox } from "@/components/auth/CheckInbox";
import { LoginForm } from "@/components/auth/LoginForm";
import { OnboardingForm } from "@/components/auth/OnboardingForm";
import { NewPasswordForm, ResetRequestForm } from "@/components/auth/PasswordForms";
import { RegisterForm } from "@/components/auth/RegisterForm";

// Formularze konta (logowanie, rejestracja, hasło, onboarding): etykiety, autouzupełnianie i grupy pól bez naruszeń axe.
const CASES: [string, ReactElement][] = [
  ["LoginForm (hasło, Apple/Google)", <LoginForm key="l" providers={["apple", "google"]} registration localMode />],
  ["LoginForm (bez rejestracji i trybu lokalnego)", <LoginForm key="l2" providers={[]} registration={false} localMode={false} />],
  ["RegisterForm", <RegisterForm key="r" />],
  ["ResetRequestForm", <ResetRequestForm key="rr" />],
  ["NewPasswordForm", <NewPasswordForm key="np" />],
  ["CheckInbox (z ponowną wysyłką)", <CheckInbox key="ci" message="Wysłaliśmy link na a@b.pl" onChangeAddress={() => {}} onResend={() => {}} />],
  ["OnboardingForm", <OnboardingForm key="o" />],
];

describe("dostępność formularzy konta (axe-core): 0 naruszeń serious/critical", () => {
  it.each(CASES)("%s", async (_name, element) => {
    expect(await seriousViolations(element)).toEqual([]);
  });
});
