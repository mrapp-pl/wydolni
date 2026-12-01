// Zgody (`consents`) i akceptacje Dokumentów (`legal_events`) — append-only jak w bazie: każda zmiana to nowy
// wpis, aktualny stan = najnowszy wpis dla celu. Repozytorium nie ma update ani remove.
// Zgody idą za aktywnym kontem (jak kolekcje): zalogowany → wiersze konta (RLS) i zapis przez `record_consent`;
// bez konta → wpisy w urządzeniu (znikają tylko przy usunięciu wszystkich danych z urządzenia, account.ts).
// Akceptacje Dokumentów na koncie obsługuje `account-remote.ts`; tutaj zostają wpisy urządzenia.

import { requiredConsent, type GrantedConsents } from "@wydolni/core/consent-scope";
import {
  CONSENTS,
  consentDocumentVersion,
  LEGAL_DOCUMENTS,
  type ConsentPurpose,
  type LegalDocument,
} from "@wydolni/core/legal-documents";
import { sha256Hex } from "@wydolni/core/sha256";
import type { Enums, Tables } from "@wydolni/db";
import { deleteModuleData, type DataModule } from "./account";
import { localCollection, type BaseRow, type CollectionOptions } from "./collection";
import { LOCAL_USER_ID } from "./index";
import { activeBackend } from "./remote";
import type { KeyValueStore } from "./store";

export type ConsentRow = Tables<"consents">;
export type LegalEventRow = Tables<"legal_events">;
export type ConsentChannel = Enums<"consent_channel">;
/** Dokumenty, które da się zaakceptować (enum `legal_document` w bazie). */
export type AcceptableDocumentId = Enums<"legal_document">;

// Cele z core muszą istnieć w enumie bazy (test w core sprawdza też samą migrację).
const PURPOSES: readonly Enums<"consent_purpose">[] = CONSENTS.map((c) => c.purpose);

export interface ConsentState {
  purpose: ConsentPurpose;
  granted: boolean;
  /** Chwila ostatniej zmiany (ISO) albo null, gdy Użytkownik nigdy nie decydował. */
  at: string | null;
  /** `<dokument>@<wersja>` z ostatniego wpisu. */
  documentVersion: string | null;
}

export type ConsentStates = Record<ConsentPurpose, ConsentState>;

/** Treść zgody pokazana Użytkownikowi i kanał — z nich powstaje dowód (`text_hash`, `channel`). */
export interface ConsentEvidence {
  text: string;
  channel: ConsentChannel;
}

export interface ConsentsRepo {
  /** Czy zgody idą teraz na konto (zalogowany), a nie do urządzenia. */
  onAccount(): Promise<boolean>;
  states(): Promise<ConsentStates>;
  isGranted(purpose: ConsentPurpose): Promise<boolean>;
  grant(purpose: ConsentPurpose, evidence: ConsentEvidence): Promise<ConsentRow>;
  withdraw(purpose: ConsentPurpose, evidence: ConsentEvidence): Promise<ConsentRow>;
  /** Wszystkie wpisy zgód od najstarszego (dowód, eksport). */
  history(): Promise<ConsentRow[]>;
  /** Akceptacja aktualnej wersji Dokumentu (wersja + hash z rejestru). */
  acceptDocument(id: AcceptableDocumentId): Promise<LegalEventRow>;
  /** Dokumenty wymagające akceptacji, których aktualnej wersji (hash) Użytkownik jeszcze nie zaakceptował. */
  pendingAcceptance(): Promise<LegalDocument[]>;
}

const mine = <T extends { user_id: string | null }>(row: T) => row.user_id === LOCAL_USER_ID;

function emptyState(purpose: ConsentPurpose): ConsentState {
  return { purpose, granted: false, at: null, documentVersion: null };
}

/** Stan zgód z historii wpisów (najnowszy wpis wygrywa; wpisy posortowane po [created_at, id]). */
export function consentStatesFrom(rows: readonly ConsentRow[]): ConsentStates {
  const states = Object.fromEntries(PURPOSES.map((p) => [p, emptyState(p as ConsentPurpose)])) as ConsentStates;
  for (const row of rows) {
    if (!(row.purpose in states)) continue;
    states[row.purpose as ConsentPurpose] = {
      purpose: row.purpose as ConsentPurpose,
      granted: row.granted,
      at: row.created_at,
      documentVersion: row.document_version,
    };
  }
  return states;
}

/** Zgody art. 9 do decyzji w `@wydolni/core/consent-scope` (np. `consentScopedDays`). */
export function grantedFrom(states: ConsentStates): GrantedConsents {
  return { health_data: states.health_data.granted, nutrition_data: states.nutrition_data.granted };
}

export function createConsentsRepo(store: KeyValueStore, options: CollectionOptions = {}): ConsentsRepo {
  const consents = localCollection<ConsentRow>(store, "consents", options);
  const events = localCollection<LegalEventRow>(store, "legal_events", options);

  function record(purpose: ConsentPurpose, granted: boolean, { text, channel }: ConsentEvidence): Promise<ConsentRow> {
    if (!text.trim()) throw new Error("Zgoda wymaga treści pokazanej Użytkownikowi (dowód: text_hash).");
    return persist({ purpose, granted, document_version: consentDocumentVersion(purpose), text_hash: sha256Hex(text), channel });
  }

  async function persist(entry: Pick<ConsentRow, "purpose" | "granted" | "document_version" | "text_hash" | "channel">): Promise<ConsentRow> {
    const { purpose, granted, channel } = entry;
    const backend = await activeBackend(store);
    if (!backend) return consents.insert({ user_id: LOCAL_USER_ID, user_pseudonym: null, ...entry });
    if (!backend.consents) throw new Error("Konto nie obsługuje zapisu zgód.");
    const id = await backend.consents.record({
      purpose,
      granted,
      documentVersion: entry.document_version,
      textHash: entry.text_hash,
      channel,
    });
    return { id, created_at: (options.now?.() ?? new Date()).toISOString(), user_id: backend.userId, user_pseudonym: null, ...entry };
  }

  /** Wpisy aktywnego konta albo urządzenia. Konto bez obsługi zgód = brak zgód (fail-closed). */
  async function rows(): Promise<ConsentRow[]> {
    const backend = await activeBackend(store);
    if (!backend) return consents.list(mine);
    return backend.consents ? backend.consents.list() : [];
  }

  const states = async () => consentStatesFrom(await rows());

  return {
    onAccount: async () => (await activeBackend(store)) !== null,
    states,
    async isGranted(purpose) {
      return (await states())[purpose].granted;
    },
    grant: (purpose, evidence) => record(purpose, true, evidence),
    withdraw: (purpose, evidence) => record(purpose, false, evidence),
    history: rows,

    acceptDocument(id) {
      const doc = LEGAL_DOCUMENTS.find((d) => d.id === id);
      if (!doc) throw new Error(`Nieznany dokument: ${id}`);
      return events.insert({
        user_id: LOCAL_USER_ID,
        user_pseudonym: null,
        event_type: "document_accepted",
        document: id,
        document_version: doc.version,
        document_hash: doc.sha256,
        metadata: {},
      });
    },

    async pendingAcceptance() {
      const accepted = new Set(
        (await events.list((e) => mine(e) && e.event_type === "document_accepted")).map((e) => `${e.document}:${e.document_hash}`),
      );
      return LEGAL_DOCUMENTS.filter((doc) => doc.requiresAcceptance && !accepted.has(`${doc.id}:${doc.sha256}`));
    },
  };
}

/** Moduły, których dane obejmuje zgoda (tryb lokalny). Tętno w aktywnościach dziennika zostaje — patrz notatka F2-2. */
export const CONSENT_DATA_MODULES: Record<ConsentPurpose, readonly DataModule[]> = {
  health_data: ["wellness"],
  nutrition_data: ["nutrition"],
  marketing_email: [],
  // Rozmowy z asystentem zostają po wycofaniu (użytkownik usuwa je w Asystencie); wycofanie zatrzymuje wysyłkę do AI.
  ai_features: [],
};

/**
 * Usuwa dane objęte zgodą tam, gdzie zapisuje aktywny tryb (urządzenie albo konto), razem z celami zależnymi od
 * zgody (waga, kroki, sen — `requiredConsent`). Wpisów samych zgód nie rusza (dowód).
 */
export async function deleteConsentData(
  store: KeyValueStore,
  purpose: ConsentPurpose,
  options: Pick<CollectionOptions, "prefix"> = {},
): Promise<number> {
  let removed = await deleteModuleData(store, CONSENT_DATA_MODULES[purpose], options);
  if (CONSENT_DATA_MODULES[purpose].length === 0) return removed;
  const goals = localCollection<BaseRow & { kind?: string | null }>(store, "goals", options);
  for (const goal of await goals.list((row) => requiredConsent("goals", { kind: row.kind }) === purpose)) {
    await goals.remove(goal.id);
    removed++;
  }
  return removed;
}

export interface WithdrawResult {
  onAccount: boolean;
  /** Ile wpisów usunięto z konta; null = nic nie usuwaliśmy (tryb urządzenia, zgoda bez danych albo błąd usunięcia). */
  deleted: number | null;
  /** Zgoda wycofana, ale usunięcie danych z konta się nie udało — trzeba ponowić („Usuń…”). */
  deleteFailed: boolean;
}

/**
 * Wycofanie zgody. Na koncie od razu usuwa dane objęte zgodą: po wycofaniu nie mamy podstawy, by je trzymać
 * (Polityka prywatności § zgody, art. 17 ust. 1 lit. b RODO). Bez konta dane leżą tylko u Użytkownika — zostają,
 * dopóki sam ich nie usunie. Najpierw zapis wycofania (dowód; jego błąd leci dalej), potem usunięcie: gdy ono się
 * nie uda, zgoda i tak jest wycofana, a wynik ma `deleteFailed` (ponowna próba przyciskiem „Usuń…”).
 */
export async function withdrawConsent(
  store: KeyValueStore,
  purpose: ConsentPurpose,
  evidence: ConsentEvidence,
  options: CollectionOptions = {},
): Promise<WithdrawResult> {
  const repo = createConsentsRepo(store, options);
  const onAccount = await repo.onAccount();
  await repo.withdraw(purpose, evidence);
  if (!onAccount || CONSENT_DATA_MODULES[purpose].length === 0) return { onAccount, deleted: null, deleteFailed: false };
  try {
    return { onAccount, deleted: await deleteConsentData(store, purpose, options), deleteFailed: false };
  } catch {
    return { onAccount, deleted: null, deleteFailed: true };
  }
}
