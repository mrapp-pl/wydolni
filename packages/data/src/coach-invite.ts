// Pełne zaproszenia trener ↔ sportowiec (decyzja właściciela 21.12.2026; migracja 20261221090100_coach_invites_full).
//  - sportowiec zaprasza trenera z wybranym zakresem i zgodą (`invite_coach`), widzi swoich trenerów, cofa dostęp;
//  - trener zaprasza sportowca (`invite_athlete`, warunki TRN-WARUNKI-002 przy tworzeniu), widzi swoje oczekujące
//    zaproszenia i może je cofnąć;
//  - sportowiec włącza i wyłącza trenerowi wpisywanie stref na aktywnym połączeniu (`allow_coach_zones_write` z osobną
//    zgodą ZGODA-TRENER-STREFY, `withdraw_coach_zones_write`; migracja 20261222120100_coach_zones_write);
//  - strona przyjęcia: podgląd bez logowania (`coach_invite_preview` — tylko ważność, kierunek, zamaskowany adres
//    i imię), szczegóły dla zaproszonego konta (`coach_invite_details`) i przyjęcie w jednej z dwóch ról.
// Bez wysyłki e-maili (nowy podprocesor = decyzja właściciela). Błędy bazy zamieniamy na krótkie powody; treść
// komunikatu bazy nigdy nie trafia do UI ani do logów.

import {
  coachSharingConsentHash,
  coachSharingConsentVersion,
  COACH_TERMS,
  COACH_ZONES_WRITE_CONSENT,
  groupsTouchedBy,
  isCoachInviteDirection,
  permissionsForGroups,
  type CoachInviteDirection,
  type CoachScopeGroup,
} from "@wydolni/core/coach-invite";
import { coachLinkState, coachTermsHash, coachTermsVersion, isCoachInviteToken, normalizeCoachEmail, type CoachLinkState } from "@wydolni/core/strength-coach-invite";
import type { Tables } from "@wydolni/db";
import type { WydolniClient } from "./supabase";

type DbError = { code?: string; message?: string };
type CoachLinkRow = Tables<"coach_links">;

export type InviteCreateError = "invalid_email" | "self" | "too_many" | "consent" | "scope" | "not_allowed" | "failed";
export type InviteAcceptError = "invalid" | "scope" | "consent" | "not_allowed" | "failed";

export type InviteCreateResult = { ok: true; linkId: string; token: string } | { ok: false; reason: InviteCreateError };
export type InviteAcceptResult = { ok: true; linkId: string } | { ok: false; reason: InviteAcceptError };

const DENIED: readonly string[] = ["42501", "PGRST301", "401", "403"];

/** Powód odmowy przy tworzeniu — po kodzie i stałych komunikatach z migracji. */
export function inviteCreateError(error: DbError): InviteCreateError {
  const message = error.message ?? "";
  if (error.code === "54000") return "too_many";
  if (error.code === "22023") {
    if (message.includes("yourself")) return "self";
    if (message.includes("consent") || message.includes("terms")) return "consent";
    if (message.includes("scope")) return "scope";
    return "invalid_email";
  }
  if (error.code !== undefined && DENIED.includes(error.code)) return "not_allowed";
  return "failed";
}

/** Powód odmowy przy przyjęciu: zły, wygasły, cudzy, użyty token to zawsze `invalid` (jeden komunikat). */
export function inviteAcceptError(error: DbError): InviteAcceptError {
  const message = error.message ?? "";
  if (error.code === "22023") {
    if (message.includes("scope")) return "scope";
    if (message.includes("consent") || message.includes("terms")) return "consent";
    return "invalid";
  }
  if (error.code !== undefined && DENIED.includes(error.code)) return "not_allowed";
  return "failed";
}

function tokenRow(data: unknown): { linkId: string; token: string } | null {
  const row: unknown = Array.isArray(data) ? data[0] : undefined;
  if (typeof row !== "object" || row === null) return null;
  const { link_id: linkId, token } = row as { link_id?: unknown; token?: unknown };
  return typeof linkId === "string" && typeof token === "string" && isCoachInviteToken(token) ? { linkId, token } : null;
}

// ----- podgląd (także bez logowania) i szczegóły (zaproszone konto) -----

/** Co wolno pokazać przed zalogowaniem: kierunek, zamaskowany adres, imię zapraszającego. */
export interface InvitePreview {
  direction: CoachInviteDirection;
  emailMasked: string;
  inviterName: string | null;
}

/** Podgląd zaproszenia (anon albo zalogowany). null = nieważne, wygasłe, użyte, cofnięte albo błąd. */
export async function previewCoachInvite(client: WydolniClient, token: string): Promise<InvitePreview | null> {
  if (!isCoachInviteToken(token)) return null;
  try {
    const { data, error } = await client.rpc("coach_invite_preview", { p_token: token });
    if (error || !Array.isArray(data)) return null;
    const row: unknown = data[0];
    if (typeof row !== "object" || row === null) return null;
    const { valid, direction, email_masked: emailMasked, inviter_name: inviterName } = row as Record<string, unknown>;
    if (valid !== true || !isCoachInviteDirection(direction) || typeof emailMasked !== "string") return null;
    return { direction, emailMasked, inviterName: typeof inviterName === "string" && inviterName.trim() !== "" ? inviterName.trim() : null };
  } catch {
    return null;
  }
}

export interface InviteDetails {
  linkId: string;
  direction: CoachInviteDirection;
  inviterName: string | null;
  /** Uprawnienia zaproszenia: zakres od sportowca albo propozycja trenera. */
  permissions: string[];
  expiresAt: string;
}

export type InviteDetailsResult = { ok: true; invite: InviteDetails } | { ok: false; reason: "invalid" | "failed" };

/** Szczegóły dla zalogowanego konta z adresem z zaproszenia; inne konto = `invalid` (bez szczegółów). */
export async function coachInviteDetails(client: WydolniClient, token: string): Promise<InviteDetailsResult> {
  if (!isCoachInviteToken(token)) return { ok: false, reason: "invalid" };
  try {
    const { data, error } = await client.rpc("coach_invite_details", { p_token: token });
    if (error) return { ok: false, reason: DENIED.includes(error.code ?? "") ? "invalid" : "failed" };
    const row: unknown = Array.isArray(data) ? data[0] : undefined;
    if (typeof row !== "object" || row === null) return { ok: false, reason: "invalid" };
    const r = row as Record<string, unknown>;
    if (typeof r.link_id !== "string" || !isCoachInviteDirection(r.direction) || !Array.isArray(r.permissions) || typeof r.expires_at !== "string") {
      return { ok: false, reason: "failed" };
    }
    return {
      ok: true,
      invite: {
        linkId: r.link_id,
        direction: r.direction,
        inviterName: typeof r.inviter_name === "string" && r.inviter_name.trim() !== "" ? r.inviter_name.trim() : null,
        permissions: r.permissions.filter((p): p is string => typeof p === "string"),
        expiresAt: r.expires_at,
      },
    };
  } catch {
    return { ok: false, reason: "failed" };
  }
}

// ----- listy -----

/** Połączenie widziane przez sportowca (karta „Trener”). */
export interface AthleteSideLink {
  id: string;
  /** Adres trenera — tylko gdy to sportowiec go zaprosił. */
  email: string | null;
  /** Imię trenera z profilu (po przyjęciu). */
  name: string | null;
  direction: CoachInviteDirection;
  state: CoachLinkState;
  groups: CoachScopeGroup[];
  /** Wpisywanie wyników badań i stref: `on` / `off` do przełączenia, null = nie dotyczy (nieaktywne albo bez podglądu stref). */
  zonesWrite: "on" | "off" | null;
  createdAt: string;
  acceptedAt: string | null;
  expiresAt: string | null;
}

/** Oczekujące zaproszenie wysłane przez trenera (karta „Zaproś podopiecznego”). */
export interface CoachSentInvite {
  id: string;
  email: string;
  state: CoachLinkState;
  createdAt: string;
  expiresAt: string | null;
}

const ORDER: Record<CoachLinkState, number> = { active: 0, pending: 1, expired: 2, revoked: 3 };
const byStateThenNewest = <T extends { state: CoachLinkState; createdAt: string }>(a: T, b: T) =>
  ORDER[a.state] - ORDER[b.state] || (a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : 0);

export type ListResult<T> = { ok: true; items: T[] } | { ok: false; reason: "not_allowed" | "failed" };
export type ZonesWriteResult = { ok: true } | { ok: false; reason: "failed" };
export type RevokeResult = { ok: true } | { ok: false; reason: "failed" };

export interface CoachInviteRepo {
  /** Sportowiec zaprasza trenera z wybranym zakresem; zgoda (wersja + SHA-256 treści dla tych grup) idzie do bazy. */
  inviteCoach(email: string, groups: readonly CoachScopeGroup[]): Promise<InviteCreateResult>;
  /** Trener zaprasza sportowca (proponuje zakres, domyślnie pełny) i potwierdza warunki TRN-WARUNKI-002. */
  inviteAthlete(email: string, groups: readonly CoachScopeGroup[]): Promise<InviteCreateResult>;
  /** Połączenia, w których zalogowany jest sportowcem (zaproszeni trenerzy i trenerzy, którzy go zaprosili). */
  listAsAthlete(now: Date): Promise<ListResult<AthleteSideLink>>;
  /** Zaproszenia wysłane przez zalogowanego trenera, jeszcze bez sportowca. */
  listSentAsCoach(now: Date): Promise<ListResult<CoachSentInvite>>;
  /** Cofnięcie dostępu albo zaproszenia: tylko `status = 'revoked'` (resztę ustawia baza). */
  revoke(linkId: string): Promise<RevokeResult>;
  /** Sportowiec pozwala trenerowi z aktywnego połączenia dodawać wersje stref; osobna zgoda (wersja + SHA-256) idzie do bazy. */
  allowZonesWrite(linkId: string): Promise<ZonesWriteResult>;
  /** Sportowiec wyłącza wpisywanie stref (od razu); reszta zakresu i wcześniejsze wersje zostają. */
  withdrawZonesWrite(linkId: string): Promise<ZonesWriteResult>;
  /** Trener przyjmuje zaproszenie od sportowca i potwierdza warunki. */
  acceptAsCoach(token: string): Promise<InviteAcceptResult>;
  /** Sportowiec przyjmuje zaproszenie trenera z wybranym zakresem i zgodą. */
  acceptAsAthlete(token: string, groups: readonly CoachScopeGroup[]): Promise<InviteAcceptResult>;
}

export function createCoachInviteRepo(client: WydolniClient): CoachInviteRepo {
  async function currentUserId(): Promise<string | null> {
    const { data } = await client.auth.getSession();
    return data.session?.user.id ?? null;
  }

  async function create(
    fn: "invite_coach" | "invite_athlete",
    email: string,
    groups: readonly CoachScopeGroup[],
  ): Promise<InviteCreateResult> {
    const normalized = normalizeCoachEmail(email);
    if (normalized === "" || normalized.length > 254) return { ok: false, reason: "invalid_email" };
    const permissions = permissionsForGroups(groups);
    if (permissions.length === 0) return { ok: false, reason: "scope" };
    try {
      const { data, error } =
        fn === "invite_coach"
          ? await client.rpc("invite_coach", {
              p_email: normalized,
              p_permissions: permissions,
              p_consent_version: coachSharingConsentVersion(),
              p_consent_hash: coachSharingConsentHash(groups),
            })
          : await client.rpc("invite_athlete", {
              p_email: normalized,
              p_permissions: permissions,
              p_terms_version: coachTermsVersion(COACH_TERMS),
              p_terms_hash: coachTermsHash(COACH_TERMS),
            });
      if (error) return { ok: false, reason: inviteCreateError(error) };
      const row = tokenRow(data);
      return row ? { ok: true, ...row } : { ok: false, reason: "failed" };
    } catch {
      return { ok: false, reason: "failed" };
    }
  }

  async function accept(call: () => PromiseLike<{ data: unknown; error: DbError | null }>): Promise<InviteAcceptResult> {
    try {
      const { data, error } = await call();
      if (error) return { ok: false, reason: inviteAcceptError(error) };
      return typeof data === "string" ? { ok: true, linkId: data } : { ok: false, reason: "failed" };
    } catch {
      return { ok: false, reason: "failed" };
    }
  }

  return {
    inviteCoach: (email, groups) => create("invite_coach", email, groups),
    inviteAthlete: (email, groups) => create("invite_athlete", email, groups),

    async listAsAthlete(now) {
      try {
        const userId = await currentUserId();
        if (!userId) return { ok: false, reason: "not_allowed" };
        const { data, error } = await client
          .from("coach_links")
          .select("*")
          .eq("athlete_id", userId)
          .order("created_at", { ascending: false });
        if (error) return { ok: false, reason: DENIED.includes(error.code ?? "") ? "not_allowed" : "failed" };
        const rows = (data ?? []) as CoachLinkRow[];
        const coachIds = [...new Set(rows.map((r) => r.coach_id).filter((id): id is string => typeof id === "string"))];
        const names = new Map<string, string>();
        if (coachIds.length > 0) {
          // Imię trenera widać tylko przy aktywnym połączeniu (widok linked_profiles); brak = sam adres.
          const { data: profiles } = await client.from("linked_profiles").select("id, display_name").in("id", coachIds);
          for (const p of (profiles ?? []) as { id: string; display_name: string | null }[]) {
            if (p.display_name?.trim()) names.set(p.id, p.display_name.trim());
          }
        }
        const items = rows.map(
          (row): AthleteSideLink => ({
            id: row.id,
            email: row.direction === "athlete_invites_coach" ? row.invited_email : null,
            name: row.coach_id ? (names.get(row.coach_id) ?? null) : null,
            direction: row.direction,
            state: coachLinkState(row, now),
            groups: groupsTouchedBy(row.permissions),
            zonesWrite:
              row.status !== "active" || !row.permissions.includes("zones_read") ? null : row.permissions.includes("zones_write") ? "on" : "off",
            createdAt: row.created_at,
            acceptedAt: row.accepted_at,
            expiresAt: row.expires_at,
          }),
        );
        return { ok: true, items: items.sort(byStateThenNewest) };
      } catch {
        return { ok: false, reason: "failed" };
      }
    },

    async listSentAsCoach(now) {
      try {
        const userId = await currentUserId();
        if (!userId) return { ok: false, reason: "not_allowed" };
        const { data, error } = await client
          .from("coach_links")
          .select("*")
          .eq("coach_id", userId)
          .eq("direction", "coach_invites_athlete")
          .eq("status", "pending")
          .order("created_at", { ascending: false });
        if (error) return { ok: false, reason: DENIED.includes(error.code ?? "") ? "not_allowed" : "failed" };
        const items = ((data ?? []) as CoachLinkRow[])
          .map((row): CoachSentInvite => ({ id: row.id, email: row.invited_email, state: coachLinkState(row, now), createdAt: row.created_at, expiresAt: row.expires_at }))
          .filter((item) => item.state === "pending");
        return { ok: true, items: items.sort(byStateThenNewest) };
      } catch {
        return { ok: false, reason: "failed" };
      }
    },

    async revoke(linkId) {
      try {
        const { data, error } = await client.from("coach_links").update({ status: "revoked" }).eq("id", linkId).select();
        if (error || !Array.isArray(data) || data.length === 0) return { ok: false, reason: "failed" };
        return { ok: true };
      } catch {
        return { ok: false, reason: "failed" };
      }
    },

    async allowZonesWrite(linkId) {
      try {
        const { error } = await client.rpc("allow_coach_zones_write", {
          p_link_id: linkId,
          p_consent_version: coachTermsVersion(COACH_ZONES_WRITE_CONSENT),
          p_consent_hash: coachTermsHash(COACH_ZONES_WRITE_CONSENT),
        });
        return error ? { ok: false, reason: "failed" } : { ok: true };
      } catch {
        return { ok: false, reason: "failed" };
      }
    },

    async withdrawZonesWrite(linkId) {
      try {
        const { error } = await client.rpc("withdraw_coach_zones_write", { p_link_id: linkId });
        return error ? { ok: false, reason: "failed" } : { ok: true };
      } catch {
        return { ok: false, reason: "failed" };
      }
    },

    async acceptAsCoach(token) {
      if (!isCoachInviteToken(token)) return { ok: false, reason: "invalid" };
      return accept(() =>
        client.rpc("accept_invite_as_coach", {
          p_token: token,
          p_terms_version: coachTermsVersion(COACH_TERMS),
          p_terms_hash: coachTermsHash(COACH_TERMS),
        }),
      );
    },

    async acceptAsAthlete(token, groups) {
      if (!isCoachInviteToken(token)) return { ok: false, reason: "invalid" };
      const permissions = permissionsForGroups(groups);
      if (permissions.length === 0) return { ok: false, reason: "scope" };
      return accept(() =>
        client.rpc("accept_invite_as_athlete", {
          p_token: token,
          p_permissions: permissions,
          p_consent_version: coachSharingConsentVersion(),
          p_consent_hash: coachSharingConsentHash(groups),
        }),
      );
    },
  };
}
