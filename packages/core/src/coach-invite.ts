// Pełne zaproszenia trener ↔ sportowiec (decyzja właściciela 21.12.2026, zamknięta beta).
// Zakres dzielimy na grupy, które widzi człowiek (pola wyboru), a baza dostaje uprawnienia `coach_permission`.
// Treść zgody sportowca jest tu dosłownie, z wersją: z tej treści (dla wybranych grup) powstaje SHA-256, który baza
// zapisuje w `legal_events` (`coach_sharing_consented`). Zmiana słowa = nowa wersja.
// WERSJA ROBOCZA 0.1-beta NA ZAMKNIĘTE TESTY — PRZED OPINIĄ PRAWNIKA. Funkcja jest za flagą
// NEXT_PUBLIC_COACH_INVITES_ENABLED, dopóki właściciel jej nie włączy. Czyste funkcje: bez sieci i daty systemowej.

import { sha256Hex } from "./sha256";
import { STRENGTH_COACH_TERMS, type CoachInviteText } from "./strength-coach-invite";

/** Uprawnienia, które może objąć pełne zaproszenie (bez `zones_write` — strefy tylko do odczytu). Kolejność = enum w bazie. */
export const COACH_INVITE_PERMISSIONS = [
  "activities",
  "plan_read",
  "plan_write",
  "zones_read",
  "races_read",
  "wellness_read",
  "strength_read",
  "strength_write",
  "nutrition_read",
] as const;

export type CoachInvitePermission = (typeof COACH_INVITE_PERMISSIONS)[number];

export type CoachScopeGroup = "activities" | "plan" | "zones" | "races" | "wellness" | "strength" | "nutrition";

/** Grupy w kolejności pokazywania; każda to zestaw uprawnień nadawany razem. */
export const COACH_SCOPE_GROUPS: readonly { id: CoachScopeGroup; permissions: readonly CoachInvitePermission[]; health: boolean }[] = [
  { id: "activities", permissions: ["activities"], health: true },
  { id: "plan", permissions: ["plan_read", "plan_write"], health: false },
  { id: "zones", permissions: ["zones_read"], health: false },
  { id: "races", permissions: ["races_read"], health: false },
  { id: "wellness", permissions: ["wellness_read"], health: true },
  { id: "strength", permissions: ["strength_read", "strength_write"], health: true },
  { id: "nutrition", permissions: ["nutrition_read"], health: true },
];

export const ALL_COACH_SCOPE_GROUPS: readonly CoachScopeGroup[] = COACH_SCOPE_GROUPS.map((g) => g.id);

const isPermission = (value: string): value is CoachInvitePermission => (COACH_INVITE_PERMISSIONS as readonly string[]).includes(value);

/** Uprawnienia dla wybranych grup: bez powtórzeń, w kolejności enumu (tak samo jak normalizuje baza). */
export function permissionsForGroups(groups: readonly CoachScopeGroup[]): CoachInvitePermission[] {
  const wanted = new Set(COACH_SCOPE_GROUPS.filter((g) => groups.includes(g.id)).flatMap((g) => g.permissions));
  return COACH_INVITE_PERMISSIONS.filter((p) => wanted.has(p));
}

/** Grupy w pełni objęte uprawnieniami (np. propozycja trenera — tylko te sportowiec może wybrać). */
export function groupsCoveredBy(permissions: readonly string[]): CoachScopeGroup[] {
  return COACH_SCOPE_GROUPS.filter((g) => g.permissions.every((p) => permissions.includes(p))).map((g) => g.id);
}

/** Grupy, których dotyczy choć jedno uprawnienie (opis zakresu istniejącego linku, także starego). */
export function groupsTouchedBy(permissions: readonly string[]): CoachScopeGroup[] {
  return COACH_SCOPE_GROUPS.filter((g) => g.permissions.some((p) => permissions.includes(p))).map((g) => g.id);
}

/** Czy lista uprawnień to poprawny zakres pełnego zaproszenia (niepusty, dozwolony, edycja tylko z podglądem). */
export function isValidCoachScope(permissions: readonly string[]): boolean {
  if (permissions.length === 0 || !permissions.every(isPermission)) return false;
  if (permissions.includes("plan_write") && !permissions.includes("plan_read")) return false;
  if (permissions.includes("strength_write") && !permissions.includes("strength_read")) return false;
  return true;
}

/** Czy wybór sportowca mieści się w propozycji trenera (baza odrzuca szerszy zakres). */
export function scopeWithin(chosen: readonly CoachScopeGroup[], proposed: readonly string[]): boolean {
  return chosen.length > 0 && permissionsForGroups(chosen).every((p) => proposed.includes(p));
}

/** Kierunek zaproszenia — jak enum `coach_invite_direction`. */
export type CoachInviteDirection = "athlete_invites_coach" | "coach_invites_athlete";

export const isCoachInviteDirection = (value: unknown): value is CoachInviteDirection =>
  value === "athlete_invites_coach" || value === "coach_invites_athlete";

/** Kto przyjmuje zaproszenie: przy „sportowiec zaprasza” — trener, przy „trener zaprasza” — sportowiec. */
export const acceptingRole = (direction: CoachInviteDirection): "coach" | "athlete" =>
  direction === "athlete_invites_coach" ? "coach" : "athlete";

/** Dokąd po przyjęciu: trener do listy podopiecznych, sportowiec na pulpit. */
export const afterAcceptPath = (direction: CoachInviteDirection): string =>
  acceptingRole(direction) === "coach" ? "/app/trener/podopieczni" : "/app";

// ----- zgoda sportowca (szkic 0.1-beta, przed opinią prawnika) -----

export const COACH_SHARING_CONSENT_ID = "ZGODA-TRENER-PELNA";
export const COACH_SHARING_CONSENT_VERSION = "0.1-beta";

/** Co obejmuje grupa — słowami zgody (część treści, z której liczy się hash). */
const CONSENT_PHRASES: Record<CoachScopeGroup, string> = {
  activities: "treningi i ich analizy, w tym tętno, tempo i trasy GPS",
  plan: "plan biegowy — podgląd i edycja, z notatkami trenera",
  zones: "strefy tętna i tempa",
  races: "kalendarz startów i wyniki",
  wellness: "regeneracja: sen, HRV, tętno spoczynkowe, waga i kroki",
  strength: "plan siłowy — podgląd i edycja, z zapisem serii, notatkami do ćwiczeń i powodami pominięcia",
  nutrition: "dziennik żywienia: posiłki, woda i ustawienia diety (tylko podgląd)",
};

/** Grupy w stałej kolejności (treść zgody nie zależy od kolejności klikania). */
const ordered = (groups: readonly CoachScopeGroup[]): CoachScopeGroup[] => ALL_COACH_SCOPE_GROUPS.filter((g) => groups.includes(g));

/** Treść zgody sportowca dla wybranych grup — dokładnie ta, z której liczy się SHA-256. */
export function coachSharingConsent(groups: readonly CoachScopeGroup[]): CoachInviteText {
  const list = ordered(groups);
  const health = COACH_SCOPE_GROUPS.some((g) => g.health && list.includes(g.id));
  const text = [
    `Udostępniam trenerowi połączonemu ze mną tym zaproszeniem dane z mojego konta w Wydolni: ${list.map((g) => CONSENT_PHRASES[g]).join("; ")}.`,
    ...(health
      ? ["Część z nich to dane o zdrowiu. Wyrażam wyraźną zgodę na ich udostępnienie temu trenerowi wyłącznie po to, by prowadził mój trening."]
      : []),
    "Trener nie zobaczy aktywności pobranych ze Stravy.",
    "Zgodę cofnę w każdej chwili w Ustawieniach („Cofnij dostęp”) — trener traci dostęp od razu.",
  ].join(" ");
  return { id: COACH_SHARING_CONSENT_ID, version: COACH_SHARING_CONSENT_VERSION, text, checkbox: "Wyrażam zgodę i udostępniam" };
}

/** Wersja zgody wysyłana do bazy (`p_consent_version`, ≤ 40 znaków): `<id>@<wersja>`. */
export const coachSharingConsentVersion = (): string => `${COACH_SHARING_CONSENT_ID}@${COACH_SHARING_CONSENT_VERSION}`;

/** SHA-256 treści zgody dla wybranych grup (64 znaki hex, małe litery — `p_consent_hash`). */
export const coachSharingConsentHash = (groups: readonly CoachScopeGroup[]): string => sha256Hex(coachSharingConsent(groups).text);

/** Warunki trenera (TRN-WARUNKI-002) — te same co przy planie siłowym. */
export const COACH_TERMS: CoachInviteText = STRENGTH_COACH_TERMS;

/** Strona zaproszenia (token = 64 znaki hex, sprawdza go wołający). */
export const coachInvitePagePath = (token: string): string => `/app/zaproszenie/${token}`;

/**
 * Powrót z e-maila „Zaproszenie do Wydolni” (Supabase Admin → inviteUserByEmail): przez /auth/callback (weryfikacja
 * linku, sesja w ciasteczkach) z powrotem na stronę zaproszenia. `origin` tylko z zaufanej konfiguracji.
 */
export const coachInviteAuthRedirect = (origin: string, token: string): string =>
  `${origin}/auth/callback?next=${encodeURIComponent(coachInvitePagePath(token))}`;
