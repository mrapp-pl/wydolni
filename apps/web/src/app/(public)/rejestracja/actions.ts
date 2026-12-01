"use server";

import { headers } from "next/headers";
import { validateRegistration, type BirthYearProblem, type RegistrationField } from "@wydolni/core/account";
import { todayLocal } from "@wydolni/core/calendar";
import { registrationEnabled } from "@/lib/supabase/config";
import { serverClient } from "@/lib/supabase/server";

export type RegisterState =
  | { status: "idle" }
  | {
      status: "error";
      errors: Partial<Record<Exclude<RegistrationField, "birthYear"> | "generic" | "closed" | "rateLimited", true>> & { birthYear?: BirthYearProblem };
      /** Tylko e-mail wraca do formularza (React 19 czyści pola po akcji); hasło i rok urodzenia nigdy. */
      email?: string;
    }
  | { status: "sent"; email: string };

/**
 * Rejestracja e-mailem — bramka REGISTRATION_ENABLED sprawdzana na serwerze (fail-closed; drugą bramką jest
 * wyłączona rejestracja w Supabase). Rok urodzenia i oświadczenie 16+ idą w metadanych konta: trigger
 * `handle_new_user` zapisuje je w profilu, więc RLS (`age_verified`) przepuszcza zapis danych od razu.
 */
export async function register(_previous: RegisterState, form: FormData): Promise<RegisterState> {
  const typedEmail = String(form.get("email") ?? "");
  if (!registrationEnabled()) return { status: "error", errors: { closed: true }, email: typedEmail };
  const parsed = validateRegistration(
    {
      email: typedEmail,
      password: String(form.get("password") ?? ""),
      birthYear: String(form.get("birthYear") ?? ""),
      ageConfirmed: form.get("ageConfirmed") === "on",
    },
    Number(todayLocal().slice(0, 4)),
  );
  if (!parsed.ok) return { status: "error", errors: parsed.errors, email: typedEmail };

  const supabase = await serverClient();
  if (!supabase) return { status: "error", errors: { closed: true }, email: typedEmail };
  const origin = process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/$/, "") || (await headers()).get("origin") || "";
  const { email, password, birthYear } = parsed.value;
  const { error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: `${origin}/auth/callback?next=/witaj`,
      data: { birth_year: String(birthYear), age_confirmed: "true" },
    },
  });
  // Istniejący adres nie zwraca błędu (Supabase przy włączonym potwierdzaniu e-maila) — bez wyroczni kont.
  if (error) {
    return { status: "error", errors: error.status === 429 ? { rateLimited: true } : { generic: true }, email: typedEmail };
  }
  return { status: "sent", email };
}
