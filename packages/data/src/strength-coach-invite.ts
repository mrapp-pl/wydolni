// Zaproszenie trenera do planu siłowego (plan docs/plans/strength-training.md §4a, etapy 2–3).
//  - sportowiec: tworzy zaproszenie (`create_strength_coach_invite`) → token do linku, widzi swoje zaproszenia
//    i trenerów, cofa dostęp (`status = 'revoked'`; resztę pól ustawia baza — guard_coach_link_update);
//  - trener: przyjmuje zaproszenie z wersją i SHA-256 warunków (`accept_strength_coach_invite`).
// Bez wysyłki e-maili (nowy podprocesor = decyzja właściciela) i bez zapisu do `consents` (zmiana zgód = decyzja
// właściciela). Lista pokazuje tylko linki siłowe — ogólne linki trenera (dane o zdrowiu) zostają poza tym ekranem.
// Błędy bazy zamieniamy na krótkie powody; treść komunikatu bazy nigdy nie trafia do UI ani do logów.

import {
  coachLinkState,
  coachTermsHash,
  coachTermsVersion,
  isCoachInviteToken,
  isStrengthOnly,
  normalizeCoachEmail,
  STRENGTH_COACH_TERMS,
  type CoachInviteText,
  type CoachLinkState,
} from "@wydolni/core/strength-coach-invite";
import type { Tables } from "@wydolni/db";
import type { WydolniClient } from "./supabase";

export type CoachLinkRow = Tables<"coach_links">;

type DbError = { code?: string; message?: string };

export type CreateInviteError = "invalid_email" | "self" | "too_many" | "not_allowed" | "failed";
export type AcceptInviteError = "invalid" | "not_allowed" | "failed";

export type CreateInviteResult = { ok: true; linkId: string; token: string } | { ok: false; reason: CreateInviteError };
export type AcceptInviteResult = { ok: true; linkId: string } | { ok: false; reason: AcceptInviteError };
export type ListLinksResult = { ok: true; links: AthleteCoachLink[] } | { ok: false; reason: "not_allowed" | "failed" };
export type RevokeResult = { ok: true } | { ok: false; reason: "failed" };

/** Link widziany przez sportowca (karta „Trener” w Ustawieniach). */
export interface AthleteCoachLink {
  id: string;
  /** Adres, na który poszło zaproszenie (trener). */
  email: string;
  state: CoachLinkState;
  createdAt: string;
  acceptedAt: string | null;
  expiresAt: string | null;
  /** Czy trener może edytować plan (`strength_write`). */
  canEdit: boolean;
}

const DENIED: readonly string[] = ["42501", "PGRST301", "401", "403"];

/** Powód odmowy przy tworzeniu zaproszenia — po kodzie i stałym komunikacie z migracji (create_coach_invite). */
export function createInviteError(error: DbError): CreateInviteError {
  const message = error.message ?? "";
  if (error.code === "54000") return "too_many";
  if (error.code === "22023" && message.includes("yourself")) return "self";
  if (error.code === "22023") return "invalid_email";
  if (error.code !== undefined && DENIED.includes(error.code)) return "not_allowed";
  return "failed";
}

/** Powód odmowy przy przyjęciu: zły, wygasły, cudzy albo nie-siłowy token to zawsze `invalid` (ten sam komunikat). */
export function acceptInviteError(error: DbError): AcceptInviteError {
  if (error.code === "22023") return "invalid";
  if (error.code !== undefined && DENIED.includes(error.code)) return "not_allowed";
  return "failed";
}

function toAthleteLink(row: CoachLinkRow, now: Date): AthleteCoachLink {
  return {
    id: row.id,
    email: row.invited_email,
    state: coachLinkState(row, now),
    createdAt: row.created_at,
    acceptedAt: row.accepted_at,
    expiresAt: row.expires_at,
    canEdit: row.permissions.includes("strength_write"),
  };
}

const ORDER: Record<CoachLinkState, number> = { active: 0, pending: 1, expired: 2, revoked: 3 };

/** Kolejność listy: aktywni trenerzy, oczekujące, wygasłe, cofnięte; w grupie najnowsze pierwsze. */
export function sortAthleteLinks(links: readonly AthleteCoachLink[]): AthleteCoachLink[] {
  return links.slice().sort((a, b) => ORDER[a.state] - ORDER[b.state] || (a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : 0));
}

export interface StrengthCoachInviteRepo {
  /** Sportowiec zaprasza trenera po adresie e-mail; zwraca jednorazowy token (link buduje aplikacja). */
  createInvite(email: string): Promise<CreateInviteResult>;
  /** Linki siłowe, w których zalogowany jest sportowcem (zaproszenia i trenerzy). */
  listLinks(now: Date): Promise<ListLinksResult>;
  /** Cofnięcie dostępu albo zaproszenia: tylko `status = 'revoked'` (resztę ustawia baza). */
  revoke(linkId: string): Promise<RevokeResult>;
  /** Trener przyjmuje zaproszenie i potwierdza warunki (wersja + SHA-256 treści). */
  accept(token: string, terms?: CoachInviteText): Promise<AcceptInviteResult>;
}

export function createStrengthCoachInviteRepo(client: WydolniClient): StrengthCoachInviteRepo {
  async function currentUserId(): Promise<string | null> {
    const { data } = await client.auth.getSession();
    return data.session?.user.id ?? null;
  }

  return {
    async createInvite(email) {
      const normalized = normalizeCoachEmail(email);
      if (normalized === "" || normalized.length > 254) return { ok: false, reason: "invalid_email" };
      try {
        const { data, error } = await client.rpc("create_strength_coach_invite", { p_email: normalized });
        if (error) return { ok: false, reason: createInviteError(error) };
        const row = Array.isArray(data) ? data[0] : undefined;
        if (!row || typeof row.link_id !== "string" || typeof row.token !== "string" || !isCoachInviteToken(row.token)) {
          return { ok: false, reason: "failed" };
        }
        return { ok: true, linkId: row.link_id, token: row.token };
      } catch {
        return { ok: false, reason: "failed" };
      }
    },

    async listLinks(now) {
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
        return { ok: true, links: sortAthleteLinks(rows.filter((r) => isStrengthOnly(r.permissions)).map((r) => toAthleteLink(r, now))) };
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

    async accept(token, terms = STRENGTH_COACH_TERMS) {
      if (!isCoachInviteToken(token)) return { ok: false, reason: "invalid" };
      try {
        const { data, error } = await client.rpc("accept_strength_coach_invite", {
          p_token: token,
          p_terms_version: coachTermsVersion(terms),
          p_terms_hash: coachTermsHash(terms),
        });
        if (error) return { ok: false, reason: acceptInviteError(error) };
        if (typeof data !== "string") return { ok: false, reason: "failed" };
        return { ok: true, linkId: data };
      } catch {
        return { ok: false, reason: "failed" };
      }
    },
  };
}
