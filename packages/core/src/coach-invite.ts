// Pełne zaproszenia trener ↔ sportowiec (decyzja właściciela 21.12.2026, zamknięta beta).
// Zakres dzielimy na grupy, które widzi człowiek (pola wyboru), a baza dostaje uprawnienia `coach_permission`.
// Treść zgody sportowca jest tu dosłownie, z wersją: z tej treści (dla wybranych grup) powstaje SHA-256, który baza
// zapisuje w `legal_events` (`coach_sharing_consented`). Zmiana słowa = nowa wersja.
// WERSJA ROBOCZA 0.2-beta NA ZAMKNIĘTE TESTY — PRZED OPINIĄ PRAWNIKA. Funkcja jest za flagą
// NEXT_PUBLIC_COACH_INVITES_ENABLED, dopóki właściciel jej nie włączy. Czyste funkcje: bez sieci i daty systemowej.

import { sha256Hex } from "./sha256";
import { STRENGTH_COACH_TERMS, type CoachInviteText } from "./strength-coach-invite";

/** Uprawnienia, które może objąć zaproszenie. Kolejność = enum w bazie. */
export const COACH_INVITE_PERMISSIONS = [
  "activities",
  "plan_read",
  "plan_write",
  "zones_read",
  "zones_write",
  "races_read",
  "wellness_read",
  "strength_read",
  "strength_write",
  "nutrition_read",
] as const;

export type CoachInvitePermission = (typeof COACH_INVITE_PERMISSIONS)[number];

export type CoachScopeGroup = "activities" | "plan" | "zones" | "races" | "wellness" | "strength" | "nutrition" | "zonesWrite";

export interface CoachScopeGroupDef {
  id: CoachScopeGroup;
  permissions: readonly CoachInvitePermission[];
  /** Dane o zdrowiu (art. 9) — zgoda dostaje wtedy zdanie o wyraźnej zgodzie. */
  health: boolean;
  /** Osobna decyzja sportowca: domyślnie wyłączona, nigdy w „pełnym zakresie”. */
  optIn?: true;
  /** Grupa, bez której tej nie da się wybrać. */
  requires?: CoachScopeGroup;
}

/** Grupy w kolejności pokazywania; każda to zestaw uprawnień nadawany razem. */
export const COACH_SCOPE_GROUPS: readonly CoachScopeGroupDef[] = [
  { id: "activities", permissions: ["activities"], health: true },
  { id: "plan", permissions: ["plan_read", "plan_write"], health: false },
  { id: "zones", permissions: ["zones_read"], health: true },
  { id: "races", permissions: ["races_read"], health: false },
  { id: "wellness", permissions: ["wellness_read"], health: true },
  { id: "strength", permissions: ["strength_read", "strength_write"], health: true },
  { id: "nutrition", permissions: ["nutrition_read"], health: true },
  // Trener wpisuje wyniki badań i strefy (decyzja właściciela 22.12.2026): osobna, jawna zgoda.
  { id: "zonesWrite", permissions: ["zones_write"], health: true, optIn: true, requires: "zones" },
];

/** Wszystkie grupy, także te wymagające osobnej decyzji — do pokazania na liście, nie do zaznaczenia z góry. */
export const ALL_COACH_SCOPE_GROUPS: readonly CoachScopeGroup[] = COACH_SCOPE_GROUPS.map((g) => g.id);

/** „Pełny zakres” proponowany z góry: bez grup, które sportowiec włącza osobno (`optIn`). */
export const DEFAULT_COACH_SCOPE_GROUPS: readonly CoachScopeGroup[] = COACH_SCOPE_GROUPS.filter((g) => !g.optIn).map((g) => g.id);

const groupDef = (id: CoachScopeGroup): CoachScopeGroupDef | undefined => COACH_SCOPE_GROUPS.find((g) => g.id === id);

/** Czy grupa to osobna decyzja sportowca (nigdy zaznaczona z góry). */
export const isOptInGroup = (id: CoachScopeGroup): boolean => groupDef(id)?.optIn === true;

/** Czy grupę można teraz zaznaczyć (np. wpisywanie stref dopiero, gdy trener widzi strefy). */
export function scopeGroupSelectable(id: CoachScopeGroup, selected: readonly CoachScopeGroup[]): boolean {
  const needs = groupDef(id)?.requires;
  return needs === undefined || selected.includes(needs);
}

/** Zaznaczenie albo odznaczenie grupy; odznaczenie zabiera też grupy, które od niej zależą. */
export function toggleScopeGroup(selected: readonly CoachScopeGroup[], id: CoachScopeGroup, on: boolean): CoachScopeGroup[] {
  if (on) return selected.includes(id) || !scopeGroupSelectable(id, selected) ? [...selected] : [...selected, id];
  return selected.filter((g) => g !== id && groupDef(g)?.requires !== id);
}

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
  if (permissions.includes("zones_write") && !permissions.includes("zones_read")) return false;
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

// ----- zgoda sportowca (szkic 0.2-beta, przed opinią prawnika) -----

export const COACH_SHARING_CONSENT_ID = "ZGODA-TRENER-PELNA";
/** 0.2-beta (22.12.2026): osobne pozwolenie na wpisywanie stref. 0.1-beta zostaje ważna dla zakresu, który opisywała. */
export const COACH_SHARING_CONSENT_VERSION = "0.2-beta";

/** Co obejmuje grupa — słowami zgody (część treści, z której liczy się hash). */
const CONSENT_PHRASES: Record<Exclude<CoachScopeGroup, "zonesWrite">, string> = {
  activities: "treningi i ich analizy, w tym tętno, tempo i trasy GPS",
  plan: "plan biegowy — podgląd i edycja, z notatkami trenera",
  zones: "strefy tętna i tempa oraz wyniki badań, z których powstały (podgląd)",
  races: "kalendarz startów i wyniki",
  wellness: "regeneracja: sen, HRV, tętno spoczynkowe, waga i kroki",
  strength: "plan siłowy — podgląd i edycja, z zapisem serii, notatkami do ćwiczeń i powodami pominięcia",
  nutrition: "dziennik żywienia: posiłki, woda i ustawienia diety (tylko podgląd)",
};

/** Pozwolenie na wpisywanie wyników badań i stref — te same zdania w zaproszeniu i przy istniejącym połączeniu. */
const ZONES_WRITE_CONSENT =
  "dodawać do mojego konta wyniki moich badań wydolnościowych i strefy tętna: datę badania, HRmax, LTHR, LT1, LT2, " +
  "tempo na LT2 i granice stref. To dane o zdrowiu. Wyrażam wyraźną zgodę na ich wpisywanie przez tego trenera " +
  "wyłącznie po to, by prowadził mój trening. Najnowsza wersja ustala strefy, których aplikacja używa w moich " +
  "treningach. Trener nie zmieni ani nie usunie żadnej zapisanej wersji. Każdą, którą doda, zobaczę w profilu " +
  "i mogę usunąć.";
const ZONES_WRITE_WITHDRAWAL =
  "Wpisywanie stref wyłączę w każdej chwili w Ustawieniach („Wyłącz wpisywanie stref”) — działa od razu. " +
  "Wersje dodane wcześniej zostają w mojej historii, dopóki ich nie usunę.";

/** Grupy w stałej kolejności (treść zgody nie zależy od kolejności klikania). */
const ordered = (groups: readonly CoachScopeGroup[]): CoachScopeGroup[] => ALL_COACH_SCOPE_GROUPS.filter((g) => groups.includes(g));

/** Treść zgody sportowca dla wybranych grup — dokładnie ta, z której liczy się SHA-256. */
export function coachSharingConsent(groups: readonly CoachScopeGroup[]): CoachInviteText {
  const list = ordered(groups);
  const health = COACH_SCOPE_GROUPS.some((g) => g.health && list.includes(g.id));
  const shared = list.flatMap((g) => (g === "zonesWrite" ? [] : [CONSENT_PHRASES[g]]));
  const writesZones = list.includes("zonesWrite");
  const text = [
    `Udostępniam trenerowi połączonemu ze mną tym zaproszeniem dane z mojego konta w Wydolni: ${shared.join("; ")}.`,
    ...(health
      ? ["Część z nich to dane o zdrowiu. Wyrażam wyraźną zgodę na ich udostępnienie temu trenerowi wyłącznie po to, by prowadził mój trening."]
      : []),
    ...(writesZones ? [`Osobno pozwalam temu trenerowi ${ZONES_WRITE_CONSENT}`] : []),
    "Trener nie zobaczy aktywności pobranych ze Stravy.",
    "Zgodę cofnę w każdej chwili w Ustawieniach („Cofnij dostęp”) — trener traci dostęp od razu.",
    ...(writesZones ? [ZONES_WRITE_WITHDRAWAL] : []),
  ].join(" ");
  return { id: COACH_SHARING_CONSENT_ID, version: COACH_SHARING_CONSENT_VERSION, text, checkbox: "Wyrażam zgodę i udostępniam" };
}

/** Wersja zgody wysyłana do bazy (`p_consent_version`, ≤ 40 znaków): `<id>@<wersja>`. */
export const coachSharingConsentVersion = (): string => `${COACH_SHARING_CONSENT_ID}@${COACH_SHARING_CONSENT_VERSION}`;

/** SHA-256 treści zgody dla wybranych grup (64 znaki hex, małe litery — `p_consent_hash`). */
export const coachSharingConsentHash = (groups: readonly CoachScopeGroup[]): string => sha256Hex(coachSharingConsent(groups).text);

/**
 * Osobna zgoda na istniejącym połączeniu: sportowiec, który ma już trenera, pozwala mu wpisywać strefy (Ustawienia).
 * Zapisuje ją `allow_coach_zones_write` (legal_events: `coach_sharing_consented`, id połączenia, co doszło).
 */
export const COACH_ZONES_WRITE_CONSENT: CoachInviteText = {
  id: "ZGODA-TRENER-STREFY",
  version: "0.1-beta",
  text: `Pozwalam temu trenerowi ${ZONES_WRITE_CONSENT} Reszta tego, co mu udostępniam, się nie zmienia. ${ZONES_WRITE_WITHDRAWAL}`,
  checkbox: "Wyrażam zgodę na wpisywanie wyników badań i stref",
};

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
