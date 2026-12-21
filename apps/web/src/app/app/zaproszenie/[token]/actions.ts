"use server";

import { headers } from "next/headers";
import { z } from "zod";
import { validateRegistration, type BirthYearProblem } from "@wydolni/core/account";
import { todayLocal } from "@wydolni/core/calendar";
import { clientKey, createRateLimiter } from "@wydolni/core/rate-limit";
import { isCoachInviteToken } from "@wydolni/core/strength-coach-invite";
import { adminClient } from "@/lib/supabase/admin";
import { coachInvitesEnabled } from "@/lib/supabase/config";
import { serverClient } from "@/lib/supabase/server";

export type InviteSignupError = "email" | "password" | "age" | "mismatch" | "exists" | "invalid" | "unavailable" | "rateLimited" | "generic" | "signIn";

export type InviteSignupState =
  | { status: "idle" }
  | {
      status: "error";
      errors: Partial<Record<InviteSignupError, true>> & { birthYear?: BirthYearProblem };
      /** Tylko e-mail wraca do formularza; hasło i rok urodzenia nigdy. */
      email?: string;
    }
  | { status: "created" };

// Zakładanie kont jest kosztowne i dotyka adresów e-mail: 5 prób na 10 minut na adres IP (klucza nie logujemy).
const limiter = createRateLimiter({ limit: 5, windowMs: 10 * 60_000 });

const FormSchema = z.object({
  token: z.string().refine(isCoachInviteToken),
  email: z.string().max(254),
  password: z.string().max(1024),
  birthYear: z.string().max(8),
  ageConfirmed: z.string().max(8).nullable(),
});

const fail = (errors: Extract<InviteSignupState, { status: "error" }>["errors"], email?: string): InviteSignupState => ({
  status: "error",
  errors,
  email,
});

/**
 * Konto z zaproszenia trenera (rejestracja ogólna zostaje zamknięta — REGISTRATION_ENABLED=false).
 * Fail-closed: bez flagi zaproszeń albo bez klucza serwisowego nic się nie dzieje. Kolejno: limit na adres IP →
 * walidacja (jak /rejestracja i /witaj: hasło, rok urodzenia, oświadczenie 16+) → ważność tokenu i zgodność
 * wpisanego adresu z zaproszeniem (funkcja w bazie, adres nie wraca do klienta) → konto przez Admin API
 * z potwierdzonym adresem i metadanymi wieku (trigger `handle_new_user` zapisuje je w profilu) → logowanie
 * (ciasteczka sesji). Przyjęcie zaproszenia robi już zalogowany użytkownik na tej samej stronie. Bez logów.
 */
export async function createInvitedAccount(_previous: InviteSignupState, form: FormData): Promise<InviteSignupState> {
  const parsedForm = FormSchema.safeParse({
    token: form.get("token"),
    email: form.get("email") ?? "",
    password: form.get("password") ?? "",
    birthYear: form.get("birthYear") ?? "",
    ageConfirmed: form.get("ageConfirmed"),
  });
  const typedEmail = typeof form.get("email") === "string" ? String(form.get("email")).slice(0, 254) : "";
  if (!coachInvitesEnabled()) return fail({ unavailable: true }, typedEmail);
  if (!limiter.allow(clientKey(await headers()), Date.now())) return fail({ rateLimited: true }, typedEmail);
  if (!parsedForm.success) {
    return parsedForm.error.issues.some((issue) => issue.path[0] === "token") ? fail({ invalid: true }, typedEmail) : fail({ generic: true }, typedEmail);
  }
  const input = parsedForm.data;

  const checked = validateRegistration(
    { email: input.email, password: input.password, birthYear: input.birthYear, ageConfirmed: input.ageConfirmed === "on" },
    Number(todayLocal().slice(0, 4)),
  );
  if (!checked.ok) return fail(checked.errors, typedEmail);
  const { email, password, birthYear } = checked.value;

  const admin = adminClient();
  if (!admin) return fail({ unavailable: true }, typedEmail);

  try {
    const { data: preview, error: previewError } = await admin.rpc("coach_invite_preview", { p_token: input.token });
    if (previewError) return fail({ generic: true }, typedEmail);
    if (!Array.isArray(preview) || preview[0]?.valid !== true) return fail({ invalid: true }, typedEmail);
    const { data: matches, error: matchError } = await admin.rpc("coach_invite_email_matches", { p_token: input.token, p_email: email });
    if (matchError) return fail({ generic: true }, typedEmail);
    if (matches !== true) return fail({ mismatch: true }, typedEmail);

    const { error: createError } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { birth_year: String(birthYear), age_confirmed: "true" },
    });
    if (createError) {
      const exists = createError.code === "email_exists" || createError.code === "user_already_exists" || createError.status === 422;
      return fail(exists ? { exists: true } : { generic: true }, typedEmail);
    }

    const supabase = await serverClient();
    if (!supabase) return fail({ signIn: true }, typedEmail);
    const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
    if (signInError) return fail({ signIn: true }, typedEmail);
    return { status: "created" };
  } catch {
    return fail({ generic: true }, typedEmail);
  }
}
