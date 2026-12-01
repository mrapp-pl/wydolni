// Panel trenera i rozmowy z AI: karty podopiecznych (`coach_athletes`), rozmowy (`ai_sessions`), wiadomości
// (`ai_messages`) i własne instrukcje asystenta (`ai_settings`). Etap „tylko właściciel”: na koncie zapisuje je
// wyłącznie administrator (RLS), w trybie bez konta leżą w urządzeniu. Karty to dane o zdrowiu osób trzecich —
// nigdy publicznie, nigdy innym użytkownikom. Limity długości jak w bazie (migracja 20261112190000).

import type { Tables } from "@wydolni/db";
import { localCollection, type CollectionOptions } from "./collection";
import { LOCAL_USER_ID } from "./index";
import type { KeyValueStore } from "./store";

export type CoachAthlete = Tables<"coach_athletes">;
export type AiSession = Tables<"ai_sessions">;
export type AiMessage = Tables<"ai_messages">;
export type AiSettings = Tables<"ai_settings">;
export type AthleteSex = "female" | "male";
export type AiMessageRole = "user" | "assistant";

export const COACH_LIMITS = {
  name: 80,
  goal: 500,
  notes: 8000,
  title: 120,
  message: 100_000,
  instructions: 20_000,
  attachments: 8,
} as const;

export interface AthleteInput {
  name: string;
  birth_year?: number | null;
  sex?: AthleteSex | null;
  weight_kg?: number | null;
  height_cm?: number | null;
  hrmax?: number | null;
  lthr?: number | null;
  goal?: string | null;
  notes?: string | null;
  /** Dzień zgody podopiecznego na analizę z użyciem AI ("YYYY-MM-DD") albo null. */
  ai_consent_on?: string | null;
}

export type AthletePatch = Partial<AthleteInput> & { archived?: boolean };

const mine = <T extends { user_id: string }>(row: T) => row.user_id === LOCAL_USER_ID;
const text = (value: string | null | undefined, max: number) => value?.trim().slice(0, max) || null;
const newestFirst = <T extends { created_at: string; id: string }>(a: T, b: T) =>
  a.created_at !== b.created_at ? (a.created_at < b.created_at ? 1 : -1) : a.id < b.id ? 1 : -1;

/** Tytuł rozmowy z pierwszej wiadomości: pierwsza linia, do 60 znaków. */
export function sessionTitleFrom(message: string): string {
  const line = message.trim().split(/\r?\n/)[0]?.trim() ?? "";
  if (!line) return "Rozmowa";
  return line.length > 60 ? `${line.slice(0, 59).trimEnd()}…` : line;
}

function athleteFields(input: AthletePatch) {
  const out: Partial<CoachAthlete> = {};
  if (input.name !== undefined) out.name = input.name.trim().slice(0, COACH_LIMITS.name);
  if (input.birth_year !== undefined) out.birth_year = input.birth_year;
  if (input.sex !== undefined) out.sex = input.sex;
  if (input.weight_kg !== undefined) out.weight_kg = input.weight_kg;
  if (input.height_cm !== undefined) out.height_cm = input.height_cm;
  if (input.hrmax !== undefined) out.hrmax = input.hrmax;
  if (input.lthr !== undefined) out.lthr = input.lthr;
  if (input.goal !== undefined) out.goal = text(input.goal, COACH_LIMITS.goal);
  if (input.notes !== undefined) out.notes = text(input.notes, COACH_LIMITS.notes);
  if (input.ai_consent_on !== undefined) out.ai_consent_on = input.ai_consent_on || null;
  if (input.archived !== undefined) out.archived = input.archived;
  return out;
}

export function createCoachRepo(store: KeyValueStore, options: CollectionOptions = {}) {
  const athletes = localCollection<CoachAthlete>(store, "coach_athletes", options);
  const sessions = localCollection<AiSession>(store, "ai_sessions", options);
  const messages = localCollection<AiMessage>(store, "ai_messages", options);
  const settings = localCollection<AiSettings>(store, "ai_settings", options);

  async function removeSession(id: string): Promise<void> {
    // Najpierw wiadomości: w urządzeniu nie ma kaskady (na koncie zrobiłaby to baza).
    for (const message of await messages.list((m) => mine(m) && m.session_id === id)) await messages.remove(message.id);
    await sessions.remove(id);
  }

  return {
    athletes,
    sessions,
    messages,
    settings,

    /** Karty trenera: aktywne przed zarchiwizowanymi, w grupie alfabetycznie. */
    async listAthletes(): Promise<CoachAthlete[]> {
      const rows = (await athletes.list(mine)).sort((a, b) => a.name.localeCompare(b.name, "pl"));
      return [...rows.filter((a) => !a.archived), ...rows.filter((a) => a.archived)];
    },

    async getAthlete(id: string): Promise<CoachAthlete | null> {
      const row = await athletes.get(id);
      return row && mine(row) ? row : null;
    },

    addAthlete(input: AthleteInput): Promise<CoachAthlete> {
      const name = input.name.trim().slice(0, COACH_LIMITS.name);
      if (!name) throw new Error("Karta podopiecznego wymaga imienia.");
      return athletes.insert({
        user_id: LOCAL_USER_ID,
        name,
        birth_year: input.birth_year ?? null,
        sex: input.sex ?? null,
        weight_kg: input.weight_kg ?? null,
        height_cm: input.height_cm ?? null,
        hrmax: input.hrmax ?? null,
        lthr: input.lthr ?? null,
        goal: text(input.goal, COACH_LIMITS.goal),
        notes: text(input.notes, COACH_LIMITS.notes),
        ai_consent_on: input.ai_consent_on || null,
        archived: false,
      });
    },

    updateAthlete(id: string, patch: AthletePatch): Promise<CoachAthlete> {
      const fields = athleteFields(patch);
      if (fields.name !== undefined && !fields.name) throw new Error("Karta podopiecznego wymaga imienia.");
      return athletes.update(id, fields);
    },

    /** Usuwa kartę razem z jej rozmowami i wiadomościami (dane podopiecznego znikają w całości). */
    async removeAthlete(id: string): Promise<void> {
      for (const session of await sessions.list((s) => mine(s) && s.athlete_id === id)) await removeSession(session.id);
      await athletes.remove(id);
    },

    /** Rozmowy podopiecznego albo — dla `null` — rozmowy o własnych danych; najnowsze pierwsze. */
    async listSessions(athleteId: string | null): Promise<AiSession[]> {
      return (await sessions.list((s) => mine(s) && s.athlete_id === athleteId)).sort(newestFirst);
    },

    async getSession(id: string): Promise<AiSession | null> {
      const row = await sessions.get(id);
      return row && mine(row) ? row : null;
    },

    startSession(athleteId: string | null, firstMessage: string): Promise<AiSession> {
      return sessions.insert({ user_id: LOCAL_USER_ID, athlete_id: athleteId, title: sessionTitleFrom(firstMessage).slice(0, COACH_LIMITS.title) });
    },

    removeSession,

    /** Wiadomości rozmowy od najstarszej. */
    listMessages(sessionId: string): Promise<AiMessage[]> {
      return messages.list((m) => mine(m) && m.session_id === sessionId);
    },

    addMessage(sessionId: string, role: AiMessageRole, content: string, attachments = 0): Promise<AiMessage> {
      return messages.insert({
        user_id: LOCAL_USER_ID,
        session_id: sessionId,
        role,
        content: content.slice(0, COACH_LIMITS.message),
        attachments: Math.max(0, Math.min(COACH_LIMITS.attachments, Math.round(attachments))),
      });
    },

    /** Własne instrukcje asystenta albo null, gdy użytkownik ich nie zapisał. */
    async instructions(): Promise<string | null> {
      return (await settings.list(mine))[0]?.instructions ?? null;
    },

    async saveInstructions(value: string): Promise<void> {
      const instructions = text(value, COACH_LIMITS.instructions);
      const existing = (await settings.list(mine))[0];
      if (existing) await settings.update(existing.id, { instructions });
      else await settings.insert({ user_id: LOCAL_USER_ID, instructions });
    },
  };
}

export type CoachRepo = ReturnType<typeof createCoachRepo>;
