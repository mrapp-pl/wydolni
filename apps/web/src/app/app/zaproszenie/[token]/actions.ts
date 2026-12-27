"use server";

import { headers } from "next/headers";
import { z } from "zod";
import { trustedSiteOrigin, validateInviteSignup, type BirthYearProblem } from "@wydolni/core/account";
import { todayLocal } from "@wydolni/core/calendar";
import { coachInviteAuthRedirect } from "@wydolni/core/coach-invite";
import { clientKey, createRateLimiter } from "@wydolni/core/rate-limit";
import { isCoachInviteToken } from "@wydolni/core/strength-coach-invite";
import { adminClient } from "@/lib/supabase/admin";
import { coachInvitesEnabled } from "@/lib/supabase/config";

export type InviteSignupError = "email" | "age" | "mismatch" | "exists" | "invalid" | "unavailable" | "rateLimited" | "generic";

export type InviteSignupState =
  | { status: "idle" }
  | {
      status: "error";
      errors: Partial<Record<InviteSignupError, true>> & { birthYear?: BirthYearProblem };
      /** Tylko e-mail wraca do formularza; rok urodzenia nigdy. */
      email?: string;
    }
  /** Link wysłany; adres pokazujemy zamaskowany (jak w podglądzie zaproszenia). */
  | { status: "sent"; emailMasked: string };

// Wysyłka e-maila z kontem jest kosztowna i dotyka adresów: 5 prób na 10 minut na adres IP (klucza nie logujemy).
// Dodatkowa warstwa — trwały limit zaproszeń jest w bazie (10 oczekujących, 20 na dobę na zapraszającego).
const limiter = createRateLimiter({ limit: 5, windowMs: 10 * 60_000 });

const FormSchema = z.object({
  token: z.string().refine(isCoachInviteToken),
  email: z.string().max(254),
  birthYear: z.string().max(8),
  ageConfirmed: z.string().max(8).nullable(),
});

const PreviewSchema = z.array(z.object({ valid: z.boolean(), email_masked: z.string().nullable() }));

const fail = (errors: Extract<InviteSignupState, { status: "error" }>["errors"], email?: string): InviteSignupState => ({
  status: "error",
  errors,
  email,
});

/**
 * Konto z zaproszenia trenera (rejestracja ogólna zostaje zamknięta — REGISTRATION_ENABLED=false).
 * Sam token NIE wystarcza: konto powstaje dopiero, gdy właściciel adresu kliknie link z e-maila (Supabase
 * Admin → inviteUserByEmail; bez hasła i bez potwierdzania adresu po stronie serwera). Fail-closed: bez flagi,
 * bez klucza serwisowego albo bez zaufanego adresu serwisu (NEXT_PUBLIC_SITE_URL) nic się nie dzieje.
 * Kolejno: flaga → limit na IP → walidacja (adres, rok urodzenia, 16+) → ważność tokenu i zgodność adresu
 * z zaproszeniem (funkcja w bazie, adres nie wraca do klienta) → e-mail z linkiem (powrót przez /auth/callback na
 * stronę zaproszenia; tam /witaj z Regulaminem, potem przyjęcie). Bez logów.
 */
export async function createInvitedAccount(_previous: InviteSignupState, form: FormData): Promise<InviteSignupState> {
  const parsedForm = FormSchema.safeParse({
    token: form.get("token"),
    email: form.get("email") ?? "",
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

  const checked = validateInviteSignup(
    { email: input.email, birthYear: input.birthYear, ageConfirmed: input.ageConfirmed === "on" },
    Number(todayLocal().slice(0, 4)),
  );
  if (!checked.ok) return fail(checked.errors, typedEmail);
  const { email, birthYear } = checked.value;

  const admin = adminClient();
  const origin = trustedSiteOrigin(process.env.NEXT_PUBLIC_SITE_URL);
  if (!admin || !origin) return fail({ unavailable: true }, typedEmail);

  try {
    const { data: previewData, error: previewError } = await admin.rpc("coach_invite_preview", { p_token: input.token });
    if (previewError) return fail({ generic: true }, typedEmail);
    const preview = PreviewSchema.safeParse(previewData);
    const row = preview.success ? preview.data[0] : undefined;
    if (!row?.valid || !row.email_masked) return fail({ invalid: true }, typedEmail);
    const { data: matches, error: matchError } = await admin.rpc("coach_invite_email_matches", { p_token: input.token, p_email: email });
    if (matchError) return fail({ generic: true }, typedEmail);
    if (matches !== true) return fail({ mismatch: true }, typedEmail);

    const { error: inviteError } = await admin.auth.admin.inviteUserByEmail(email, {
      redirectTo: coachInviteAuthRedirect(origin, input.token),
      data: { birth_year: String(birthYear), age_confirmed: "true" },
    });
    if (inviteError) {
      // Tylko po kodzie GoTrue (np. weak_password czy inny 422 to nie „konto istnieje”).
      if (inviteError.code === "email_exists" || inviteError.code === "user_already_exists") return fail({ exists: true }, typedEmail);
      if (inviteError.code === "over_email_send_rate_limit" || inviteError.code === "over_request_rate_limit") {
        return fail({ rateLimited: true }, typedEmail);
      }
      return fail({ generic: true }, typedEmail);
    }
    return { status: "sent", emailMasked: row.email_masked };
  } catch {
    return fail({ generic: true }, typedEmail);
  }
}
