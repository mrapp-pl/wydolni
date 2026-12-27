// Reguły formularzy konta (rejestracja, logowanie, nowe hasło) — wspólne dla web, mobile i akcji serwera.
// Hasło: min. 8 znaków, litera i cyfra, najwyżej 72 bajty UTF-8 (bcrypt w Supabase Auth bierze tylko prefiks —
// docs/baza-wiedzy/03, lekcja 5). Wiek: konto od 16 lat (isAllowedBirthYear).

import { isAllowedBirthYear } from "./athlete";
import { utf8Bytes } from "./hash";

export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_BYTES = 72;

export type PasswordProblem = "too_short" | "too_long" | "needs_letter" | "needs_digit";

/** Pierwszy problem z hasłem albo null, gdy hasło spełnia zasady. */
export function passwordProblem(password: string): PasswordProblem | null {
  if ([...password].length < PASSWORD_MIN_LENGTH) return "too_short";
  if (utf8Bytes(password).length > PASSWORD_MAX_BYTES) return "too_long";
  if (!/\p{L}/u.test(password)) return "needs_letter";
  if (!/\p{Nd}/u.test(password)) return "needs_digit";
  return null;
}

/** Normalizacja adresu: bez spacji na brzegach, małe litery (jak `coach_links.invited_email`). */
export const normalizeEmail = (email: string) => email.trim().toLowerCase();

/** Prosta kontrola kształtu adresu (resztę sprawdza wysłanie linku). */
export function isEmail(email: string): boolean {
  const value = normalizeEmail(email);
  return value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

export interface RegistrationInput {
  email: string;
  password: string;
  /** rok urodzenia jako tekst z pola formularza */
  birthYear: string;
  ageConfirmed: boolean;
}

export type RegistrationField = "email" | "password" | "birthYear" | "age";

/** `format` = pusty / nie cztery cyfry; `range` = poprawny rok, ale poniżej 16 lat albo z przyszłości. */
export type BirthYearProblem = "format" | "range";

export type RegistrationErrors = Partial<Record<Exclude<RegistrationField, "birthYear">, true>> & { birthYear?: BirthYearProblem };

export type RegistrationResult =
  | { ok: true; value: { email: string; password: string; birthYear: number } }
  | { ok: false; errors: RegistrationErrors };

/** Co jest nie tak z rokiem urodzenia z pola formularza (null = w porządku); wspólne dla rejestracji i onboardingu. */
export function birthYearProblem(raw: string, currentYear: number): BirthYearProblem | null {
  const text = raw.trim();
  if (!/^\d{4}$/.test(text)) return "format";
  return isAllowedBirthYear(Number(text), currentYear) ? null : "range";
}

/** Walidacja rejestracji; `currentYear` = rok w Europe/Warsaw (todayLocal). */
export function validateRegistration(input: RegistrationInput, currentYear: number): RegistrationResult {
  const errors: RegistrationErrors = {};
  if (!isEmail(input.email)) errors.email = true;
  if (passwordProblem(input.password)) errors.password = true;
  const yearProblem = birthYearProblem(input.birthYear, currentYear);
  if (yearProblem) errors.birthYear = yearProblem;
  const year = Number(input.birthYear.trim());
  if (!input.ageConfirmed) errors.age = true;
  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return { ok: true, value: { email: normalizeEmail(input.email), password: input.password, birthYear: year } };
}

export interface InviteSignupInput {
  email: string;
  /** rok urodzenia jako tekst z pola formularza */
  birthYear: string;
  ageConfirmed: boolean;
}

export type InviteSignupErrors = Omit<RegistrationErrors, "password">;

export type InviteSignupResult = { ok: true; value: { email: string; birthYear: number } } | { ok: false; errors: InviteSignupErrors };

/**
 * Konto z zaproszenia trenera: adres, rok urodzenia i oświadczenie 16+ jak przy rejestracji, ale BEZ hasła —
 * konto powstaje dopiero po kliknięciu linku w e-mailu (dowód skrzynki); hasło można ustawić później.
 */
export function validateInviteSignup(input: InviteSignupInput, currentYear: number): InviteSignupResult {
  const errors: InviteSignupErrors = {};
  if (!isEmail(input.email)) errors.email = true;
  const yearProblem = birthYearProblem(input.birthYear, currentYear);
  if (yearProblem) errors.birthYear = yearProblem;
  if (!input.ageConfirmed) errors.age = true;
  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return { ok: true, value: { email: normalizeEmail(input.email), birthYear: Number(input.birthYear.trim()) } };
}

/**
 * Zaufany adres serwisu do linków w e-mailach (z konfiguracji, nigdy z nagłówka Host): tylko http(s), sam origin.
 * null = brak albo zły adres — wtedy wysyłki linku nie robimy (fail-closed).
 */
export function trustedSiteOrigin(raw: string | null | undefined): string | null {
  const value = raw?.trim();
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url.origin : null;
  } catch {
    return null;
  }
}

/**
 * Bezpieczny adres powrotu po linku z e-maila: tylko ścieżka w obrębie serwisu (bez `//host`, `\` i schematu),
 * inaczej `fallback`. Chroni przed otwartym przekierowaniem w /auth/callback.
 */
export function safeRedirectPath(next: string | null | undefined, fallback = "/app"): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.includes("\\") || /[\u0000-\u001f]/.test(next)) {
    return fallback;
  }
  return next;
}

const INVITE_PAGE = /^\/app\/zaproszenie\/[0-9a-f]{64}\/?$/;

/**
 * Dokąd odesłać zalogowanego bez onboardingu albo bez akceptacji bieżących Dokumentów: /witaj. Ze strony zaproszenia
 * trenera z powrotem na nią (`?dalej=`), żeby po Regulaminie i Polityce prywatności przyjąć zaproszenie.
 */
export function welcomePath(currentPath: string | null | undefined): string {
  return currentPath && INVITE_PAGE.test(currentPath) ? `/witaj?dalej=${encodeURIComponent(currentPath)}` : "/witaj";
}

/** Odstęp między kolejnymi wysyłkami linku z e-maila (ekran „Sprawdź skrzynkę”). */
export const RESEND_COOLDOWN_SECONDS = 60;

/** Ile pełnych sekund zostało do możliwej ponownej wysyłki (0 = można już). Czas w ms; zegar cofnięty = pełny odstęp. */
export function resendSecondsLeft(sentAtMs: number, nowMs: number, cooldownSeconds = RESEND_COOLDOWN_SECONDS): number {
  const elapsed = Math.max(0, nowMs - sentAtMs);
  return Math.max(0, Math.ceil(cooldownSeconds - elapsed / 1000));
}
