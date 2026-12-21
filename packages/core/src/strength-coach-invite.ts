// Zaproszenie trenera tylko do planu siłowego (plan docs/plans/strength-training.md §4a, etapy 2–3).
// Teksty zgody (sportowiec) i warunków (trener) są tu dosłownie, z wersją: z tej treści powstaje SHA-256, który baza
// zapisuje w `legal_events` (`accept_strength_coach_invite`). Zmiana słowa = nowa wersja.
// Szkice do opinii prawnika (TRN-WARUNKI-002 „po opinii prawnika”) — funkcja jest wyłączona flagą, dopóki właściciel
// jej nie włączy. Czyste funkcje: bez sieci, bez daty systemowej (chwila przychodzi z zewnątrz).

import { sha256Hex } from "./sha256";

export interface CoachInviteText {
  /** Identyfikator tekstu w rejestrze prawnym. */
  id: string;
  version: string;
  /** Treść pokazana przed zaznaczeniem pola — dokładnie ta, z której liczy się hash. */
  text: string;
  /** Etykieta wymaganego pola wyboru. */
  checkbox: string;
}

/** Sportowiec, zanim zobaczy link do udostępnienia (§4a). */
export const STRENGTH_COACH_ATHLETE_CONSENT: CoachInviteText = {
  id: "ZGODA-TRENER-SILOWY",
  version: "0.1",
  text:
    "Trener zobaczy i będzie mógł edytować Twój plan siłowy. Zobaczy też Twój zapis serii, notatki do ćwiczeń " +
    "i powody pominięcia (np. ból). Nie zobaczy biegów, tras, tętna, snu, wagi ani posiłków. Dostęp cofniesz " +
    "w każdej chwili w Ustawieniach — trener traci go od razu.",
  checkbox: "Rozumiem i zapraszam",
};

/** Trener przy przyjęciu zaproszenia (TRN-WARUNKI-002, §4a). */
export const STRENGTH_COACH_TERMS: CoachInviteText = {
  id: "TRN-WARUNKI-002",
  version: "0.1",
  text:
    "Korzystam z danych zawodnika wyłącznie w Wydolni i wyłącznie po to, by z nim współpracować. Nie kopiuję, " +
    "nie pobieram i nie udostępniam ich dalej. Zawodnik może cofnąć mój dostęp w każdej chwili.",
  checkbox: "Potwierdzam",
};

/** Wersja warunków wysyłana do bazy (`p_terms_version`, ≤ 40 znaków): `<id>@<wersja>`. */
export const coachTermsVersion = (terms: CoachInviteText = STRENGTH_COACH_TERMS): string => `${terms.id}@${terms.version}`;

/** SHA-256 treści warunków (64 znaki hex, małe litery — `p_terms_hash`). */
export const coachTermsHash = (terms: CoachInviteText = STRENGTH_COACH_TERMS): string => sha256Hex(terms.text);

/** Uprawnienia zaproszenia siłowego — dokładnie te nadaje `create_strength_coach_invite`. */
export const STRENGTH_COACH_PERMISSIONS = ["strength_read", "strength_write"] as const;

/** Czy link obejmuje wyłącznie plan siłowy (żadnego uprawnienia spoza `strength_*`). */
export function isStrengthOnly(permissions: readonly string[]): boolean {
  return permissions.length > 0 && permissions.every((p) => (STRENGTH_COACH_PERMISSIONS as readonly string[]).includes(p));
}

/** Token z bazy: dwa UUID bez myślników = 64 znaki hex. Wszystko inne odrzucamy bez pytania serwera. */
export function isCoachInviteToken(value: string): boolean {
  return /^[0-9a-f]{64}$/.test(value);
}

/** Ścieżka strony przyjęcia zaproszenia (bez adresu strony — dokleja go aplikacja). */
export function coachInvitePath(token: string): string {
  return `/app/zaproszenie/${token}`;
}

export type CoachLinkState = "pending" | "active" | "expired" | "revoked";

export interface CoachLinkLike {
  status: "pending" | "active" | "revoked";
  expires_at: string | null;
}

/** Stan linku do pokazania: oczekujące po terminie (`expires_at`) to „wygasło”, choć w bazie dalej `pending`. */
export function coachLinkState(link: CoachLinkLike, now: Date): CoachLinkState {
  if (link.status !== "pending") return link.status;
  if (link.expires_at === null) return "pending";
  const expires = Date.parse(link.expires_at);
  return Number.isFinite(expires) && expires <= now.getTime() ? "expired" : "pending";
}

/** Czy link da się jeszcze cofnąć (oczekujący w terminie albo aktywny). */
export const coachLinkRevocable = (state: CoachLinkState): boolean => state === "pending" || state === "active";

/** Adres e-mail trenera: bez spacji na brzegach, małe litery (baza i tak porównuje bez wielkości liter). */
export function normalizeCoachEmail(value: string): string {
  return value.trim().toLowerCase();
}
