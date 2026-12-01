// Konto w Supabase poza kolekcjami: stan onboardingu, zgody z art. 9 RODO (przez `record_consent`, z hashem
// pokazanej treści), akceptacja Dokumentów (`record_document_acceptance`) i usunięcie konta (`delete_my_account`).
// Wspólne dla web i mobile.

import { sha256Hex } from "@wydolni/core/hash";
import { missingAcceptances, type LegalDocument } from "@wydolni/core/legal-documents";
import type { Enums, Tables } from "@wydolni/db";
import { AccountDataError, type WydolniClient } from "./supabase";

export type ConsentPurpose = Enums<"consent_purpose">;
export type ConsentChannel = Enums<"consent_channel">;

/** Treść zgody dokładnie tak, jak ją pokazujemy — hash idzie do `consents.text_hash`. */
export interface ConsentText {
  purpose: ConsentPurpose;
  /** wersja treści (zmiana tekstu = nowa wersja) */
  version: string;
  text: string;
}

/** Wersja treści zgód z onboardingu (`auth.onboarding.consents.*.text`); zmiana treści = nowa data tutaj. */
export const ONBOARDING_CONSENT_VERSION = "2026-11-02";

/** Potwierdzenie usunięcia konta — to samo słowo co przy usunięciu danych z urządzenia. */
export const DELETE_ACCOUNT_CONFIRMATION = "USUŃ";

/** Czy konto przeszło onboarding: rok urodzenia z oświadczeniem 16+ (warunek RLS) i typ użytkownika. */
export function onboardingComplete(
  profile: Pick<Tables<"profiles">, "birth_year" | "age_confirmed_at" | "user_type"> | null,
): boolean {
  return Boolean(profile?.birth_year && profile.age_confirmed_at && profile.user_type);
}

export function consentHash(consent: ConsentText): string {
  return sha256Hex(consent.text);
}

/** Zapis wyrażenia albo wycofania zgody (nowy wiersz w `consents`; aktualny stan = najnowszy wiersz). */
export async function recordConsent(
  client: WydolniClient,
  consent: ConsentText,
  granted: boolean,
  channel: ConsentChannel,
): Promise<void> {
  const { error } = await client.rpc("record_consent", {
    p_purpose: consent.purpose,
    p_granted: granted,
    p_document_version: consent.version,
    p_text_hash: consentHash(consent),
    p_channel: channel,
  });
  if (error) throw new AccountDataError("consents", error.code, error.message);
}

/** Dokumenty (z `RECORDED_DOCUMENTS`), których bieżącej wersji zalogowany użytkownik jeszcze nie zaakceptował. */
export async function pendingAcceptances(client: WydolniClient): Promise<LegalDocument[]> {
  const { data, error } = await client
    .from("legal_events")
    .select("document, document_version, document_hash")
    .eq("event_type", "document_accepted");
  if (error) throw new AccountDataError("legal_events", error.code, error.message);
  return missingAcceptances(data ?? []);
}

/** Zapis akceptacji (nowy wiersz w `legal_events` na każdy dokument: id, wersja, SHA-256 treści). */
export async function recordAcceptances(client: WydolniClient, documents: readonly LegalDocument[]): Promise<void> {
  for (const doc of documents) {
    const { error } = await client.rpc("record_document_acceptance", {
      p_document: doc.id as Enums<"legal_document">,
      p_document_version: doc.version,
      p_document_hash: doc.sha256,
    });
    if (error) throw new AccountDataError("legal_events", error.code, error.message);
  }
}

/** Aktualny stan zgód zalogowanego użytkownika (brak wpisu = brak zgody). */
export async function currentConsents(client: WydolniClient): Promise<Partial<Record<ConsentPurpose, boolean>>> {
  const { data, error } = await client
    .from("consents")
    .select("purpose, granted, created_at, id")
    .order("created_at", { ascending: false })
    .order("id", { ascending: false });
  if (error) throw new AccountDataError("consents", error.code, error.message);
  const state: Partial<Record<ConsentPurpose, boolean>> = {};
  for (const row of data ?? []) if (state[row.purpose] === undefined) state[row.purpose] = row.granted;
  return state;
}

/**
 * Usuwa konto z danymi (serwer: `delete_my_account`) i wylogowuje. Dowody zgód zostają z pseudonimem.
 * Dane w urządzeniu czyści osobno `deleteAllData` (account.ts).
 */
export async function deleteAccount(client: WydolniClient): Promise<void> {
  const { error } = await client.rpc("delete_my_account", { p_confirm: DELETE_ACCOUNT_CONFIRMATION });
  if (error) throw new AccountDataError("profiles", error.code, error.message);
  await client.auth.signOut({ scope: "local" });
}
