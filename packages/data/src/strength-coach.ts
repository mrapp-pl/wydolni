// Trening siłowy z perspektywy trenera: czyta i układa plan podopiecznego (`athleteId`) na jego koncie Supabase
// (plan docs/plans/strength-training.md §4a, etap 4). Repozytorium sportowca (`createStrengthRepo`) zostaje bez zmian.
//
// Granice (te same co w RLS, tu sprawdzane jeszcze raz po stronie klienta):
//  - programy, sesje i ćwiczenia: odczyt i zapis (uprawnienie `strength_write`);
//  - dzienniki ćwiczeń i serie: tylko odczyt; jedyny zapis to `coach_reply` (nic poza nim nie wychodzi z klienta);
//  - każde zapytanie ma `athlete_id = athleteId`; tabele siłowe nie mają danych ze Stravy (pole `source` nie istnieje);
//  - brak dostępu (brak zaproszenia, cofnięty link) to wynik `no_access`, nie wyjątek.
// Nie wywołuje żadnego RPC zaproszeń. Wartości przechodzą przez `strengthRowForDb` (limity kolumn).

import { ACCESSORY_LABEL, isAccessoryLabel, parseAccessoryLine } from "@wydolni/core/strength-accessory";
import { progressPrescription, type ProgressionOptions, type StrengthProgram, type StrengthProgramStatus } from "@wydolni/core/strength";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  toExerciseLog,
  toPrescription,
  toProgram,
  toSession,
  type LoadedProgram,
  type PrescriptionInput,
  type PrescriptionPatch,
  type ProgramInput,
  type StrengthExerciseLogRow,
  type StrengthPrescriptionRow,
  type StrengthProgramRow,
  type StrengthSessionRow,
  type StrengthSetLogRow,
} from "./strength";
import { strengthRowForDb, type StrengthTable } from "./strength-db";
import type { WydolniClient } from "./supabase";

type Row = Record<string, unknown>;
type DbError = { code?: string; message: string };

export type CoachResult<T> = { ok: true; data: T } | { ok: false; reason: "no_access" | "failed" };

/** Kody odmowy: RLS / uprawnienia (Postgres 42501), brak sesji lub uprawnień (PostgREST, HTTP). */
const DENIED_CODES: readonly string[] = ["42501", "PGRST301", "401", "403"];

const ok = <T>(data: T): CoachResult<T> => ({ ok: true, data });
const noAccess = { ok: false, reason: "no_access" } as const;
const failed = { ok: false, reason: "failed" } as const;
const fromError = (error: DbError) => (error.code !== undefined && DENIED_CODES.includes(error.code) ? noAccess : failed);
/** Refusal (RLS, no session) → `no_access`, anything else → `failed`; shared by the coach repositories. */
export const coachErrorResult = fromError;

/** Kolumny, które trener może zmienić w planie (reszta — id, athlete_id, program_id… — nigdy nie wychodzi w `update`). */
const PATCHABLE = {
  strength_programs: ["title", "starts_on", "weeks", "status", "notes"],
  strength_sessions: ["label", "planned_on", "week", "position"],
  strength_prescriptions: [
    "exercise", "catalog_key", "reps_text", "sets", "rir", "tempo", "rest_text", "load_text", "coach_comment", "video_url", "optional", "position",
  ],
} as const satisfies Partial<Record<StrengthTable, readonly string[]>>;

function pick(patch: Row, allowed: readonly string[]): Row {
  return Object.fromEntries(Object.entries(patch).filter(([k, v]) => allowed.includes(k) && v !== undefined));
}

const byPosition = <T extends { position: number }>(a: T, b: T) => a.position - b.position;

export interface CoachStrengthOptions {
  /** Rozmiar strony przy czytaniu (PostgREST oddaje domyślnie do 1000 wierszy). */
  pageSize?: number;
}

/**
 * @param client klient Supabase zalogowanego trenera
 * @param athleteId konto podopiecznego, którego plan trener otwiera
 * @param coachId konto trenera (autor programów, `author_id`)
 */
export function createCoachStrengthRepo(client: WydolniClient, athleteId: string, coachId: string, options: CoachStrengthOptions = {}) {
  const db = client as unknown as SupabaseClient;
  const pageSize = options.pageSize ?? 1000;

  /** Wszystkie wiersze podopiecznego z tabeli (zawsze `athlete_id = athleteId`), opcjonalnie zawężone do `ids` w kolumnie `column`. */
  async function readRows<T>(table: StrengthTable, column?: string, ids?: readonly string[]): Promise<CoachResult<T[]>> {
    if (ids !== undefined && ids.length === 0) return ok([]);
    const rows: T[] = [];
    for (let from = 0; ; from += pageSize) {
      let query = db.from(table).select("*").eq("athlete_id", athleteId);
      if (column !== undefined && ids !== undefined) query = query.in(column, [...ids]);
      const { data, error } = await query.order("id", { ascending: true }).range(from, from + pageSize - 1);
      if (error) return fromError(error);
      const page = (data ?? []) as T[];
      rows.push(...page);
      if (page.length < pageSize) break;
    }
    return ok(rows);
  }

  async function insertRow<T>(table: StrengthTable, values: Row): Promise<CoachResult<T>> {
    const row = strengthRowForDb(table, { ...values, athlete_id: athleteId });
    const { data, error } = await db.from(table).insert(row).select("*").single();
    if (error) return fromError(error);
    return data ? ok(data as T) : noAccess;
  }

  async function updateRow<T>(table: StrengthTable, id: string, patch: Row): Promise<CoachResult<T>> {
    const values = strengthRowForDb(table, patch);
    if (Object.keys(values).length === 0) return failed;
    const { data, error } = await db.from(table).update(values).eq("id", id).eq("athlete_id", athleteId).select("*").maybeSingle();
    if (error) return fromError(error);
    // RLS ukrywa cudze i niedostępne wiersze: zero zmienionych wierszy to brak dostępu (albo brak rekordu).
    return data ? ok(data as T) : noAccess;
  }

  async function deleteRow(table: StrengthTable, id: string): Promise<CoachResult<true>> {
    const { data, error } = await db.from(table).delete().eq("id", id).eq("athlete_id", athleteId).select("id");
    if (error) return fromError(error);
    return (data ?? []).length > 0 ? ok(true) : noAccess;
  }

  async function nextPosition(table: "strength_sessions" | "strength_prescriptions", column: string, parentId: string, extra?: (r: Row) => boolean) {
    const found = await readRows<Row & { position: number }>(table, column, [parentId]);
    if (!found.ok) return found;
    const rows = extra ? found.data.filter(extra) : found.data;
    return ok(Math.max(0, ...rows.map((r) => r.position)) + 1);
  }

  /** Kopiuje ćwiczenia sesji `fromId` do `toId` (bez zapisów sportowca); `next` podaje reps/load po ewentualnej progresji. */
  async function copyPrescriptions(
    fromId: string,
    toId: string,
    next: (p: StrengthPrescriptionRow) => { repsText: string; loadText: string },
  ): Promise<CoachResult<true>> {
    const rows = await readRows<StrengthPrescriptionRow>("strength_prescriptions", "session_id", [fromId]);
    if (!rows.ok) return rows;
    for (const [i, p] of [...rows.data].sort(byPosition).entries()) {
      const { repsText, loadText } = next(p);
      const res = await insertRow<StrengthPrescriptionRow>("strength_prescriptions", {
        session_id: toId, position: i + 1, exercise: p.exercise, catalog_key: p.catalog_key, reps_text: repsText, sets: p.sets,
        rir: p.rir, tempo: p.tempo, rest_text: p.rest_text, load_text: loadText, coach_comment: p.coach_comment,
        video_url: p.video_url, optional: p.optional,
      });
      if (!res.ok) return res;
    }
    return ok(true);
  }

  return {
    // ----- odczyt -----
    async listPrograms(): Promise<CoachResult<StrengthProgram[]>> {
      const rows = await readRows<StrengthProgramRow>("strength_programs");
      return rows.ok ? ok(rows.data.map(toProgram)) : rows;
    },

    /** Program z sesjami, ćwiczeniami i zapisem sportowca (tylko do odczytu). Brak programu = `no_access`. */
    async load(programId: string): Promise<CoachResult<LoadedProgram>> {
      const programs = await readRows<StrengthProgramRow>("strength_programs", "id", [programId]);
      if (!programs.ok) return programs;
      const program = programs.data[0];
      if (!program) return noAccess;
      const sessions = await readRows<StrengthSessionRow>("strength_sessions", "program_id", [programId]);
      if (!sessions.ok) return sessions;
      const sessionIds = sessions.data.map((s) => s.id);
      const prescriptions = await readRows<StrengthPrescriptionRow>("strength_prescriptions", "session_id", sessionIds);
      if (!prescriptions.ok) return prescriptions;
      const prescriptionIds = prescriptions.data.map((p) => p.id);
      const logs = await readRows<StrengthExerciseLogRow>("strength_exercise_logs", "prescription_id", prescriptionIds);
      if (!logs.ok) return logs;
      const sets = await readRows<StrengthSetLogRow>("strength_set_logs", "exercise_log_id", logs.data.map((l) => l.id));
      if (!sets.ok) return sets;

      const out: LoadedProgram = { program: toProgram(program), sessions: [], accessory: [] };
      for (const s of [...sessions.data].sort((a, b) => a.week - b.week || byPosition(a, b))) {
        const items = prescriptions.data
          .filter((p) => p.session_id === s.id)
          .sort(byPosition)
          .map((p) => {
            const log = logs.data.find((l) => l.prescription_id === p.id);
            return { prescription: toPrescription(p), log: log ? toExerciseLog(log, sets.data) : null };
          });
        (isAccessoryLabel(s.label) ? out.accessory : out.sessions).push({ session: toSession(s), items });
      }
      return ok(out);
    },

    // ----- plan (strength_write) -----
    createProgram(input: ProgramInput): Promise<CoachResult<StrengthProgramRow>> {
      return insertRow<StrengthProgramRow>("strength_programs", {
        author_id: coachId,
        title: input.title.trim(),
        starts_on: input.starts_on ?? null,
        weeks: Math.max(1, Math.round(input.weeks ?? 4)),
        status: (input.status ?? "draft") satisfies StrengthProgramStatus,
        notes: input.notes ?? "",
      });
    },
    updateProgram: (id: string, patch: Partial<ProgramInput>) =>
      updateRow<StrengthProgramRow>("strength_programs", id, pick(patch, PATCHABLE.strength_programs)),
    removeProgram: (id: string) => deleteRow("strength_programs", id),

    async addSession(programId: string, week: number, label: string): Promise<CoachResult<StrengthSessionRow>> {
      const position = await nextPosition("strength_sessions", "program_id", programId, (r) => r.week === week);
      if (!position.ok) return position;
      return insertRow<StrengthSessionRow>("strength_sessions", { program_id: programId, week, label: label.trim(), position: position.data, planned_on: null });
    },
    updateSession: (id: string, patch: Partial<Pick<StrengthSessionRow, "label" | "planned_on" | "week">>) =>
      updateRow<StrengthSessionRow>("strength_sessions", id, pick(patch, PATCHABLE.strength_sessions)),
    removeSession: (id: string) => deleteRow("strength_sessions", id),

    async addPrescription(sessionId: string, input: PrescriptionInput): Promise<CoachResult<StrengthPrescriptionRow>> {
      const position = await nextPosition("strength_prescriptions", "session_id", sessionId);
      if (!position.ok) return position;
      return insertRow<StrengthPrescriptionRow>("strength_prescriptions", {
        session_id: sessionId,
        position: position.data,
        exercise: input.exercise.trim(),
        catalog_key: input.catalog_key ?? null,
        reps_text: input.reps_text ?? "",
        sets: input.sets ?? null,
        rir: input.rir ?? "",
        tempo: input.tempo ?? "",
        rest_text: input.rest_text ?? "",
        load_text: input.load_text ?? "",
        coach_comment: input.coach_comment ?? "",
        video_url: input.video_url ?? "",
        optional: input.optional ?? false,
      });
    },
    updatePrescription: (id: string, patch: PrescriptionPatch) =>
      updateRow<StrengthPrescriptionRow>("strength_prescriptions", id, pick(patch, PATCHABLE.strength_prescriptions)),
    removePrescription: (id: string) => deleteRow("strength_prescriptions", id),

    /** Nowa kolejność ćwiczeń sesji (`orderedIds`; pominięte idą na koniec). Zmienia tylko `position`. */
    async reorder(sessionId: string, orderedIds: readonly string[]): Promise<CoachResult<true>> {
      const found = await readRows<StrengthPrescriptionRow>("strength_prescriptions", "session_id", [sessionId]);
      if (!found.ok) return found;
      const rank = (id: string) => (orderedIds.includes(id) ? orderedIds.indexOf(id) : orderedIds.length);
      const sorted = [...found.data].sort((a, b) => rank(a.id) - rank(b.id) || a.position - b.position);
      for (const [i, row] of sorted.entries()) {
        if (row.position === i + 1) continue;
        const res = await updateRow<StrengthPrescriptionRow>("strength_prescriptions", row.id, { position: i + 1 });
        if (!res.ok) return res;
      }
      return ok(true);
    },

    /** Linia akcesoriów („clamshells 3x12 na stronę”) w bloku danego tygodnia; blok powstaje przy pierwszej linii. */
    async addAccessory(programId: string, week: number, line: string): Promise<CoachResult<StrengthPrescriptionRow | null>> {
      const parsed = parseAccessoryLine(line);
      if (parsed === null) return ok(null);
      const sessions = await readRows<StrengthSessionRow>("strength_sessions", "program_id", [programId]);
      if (!sessions.ok) return sessions;
      let block = sessions.data.find((s) => s.week === week && isAccessoryLabel(s.label)) ?? null;
      if (block === null) {
        const created = await this.addSession(programId, week, ACCESSORY_LABEL);
        if (!created.ok) return created;
        block = created.data;
      }
      return this.addPrescription(block.id, { exercise: parsed.exercise, sets: parsed.sets, reps_text: parsed.repsText, coach_comment: parsed.note });
    },

    /** Kopia treningu w tym samym tygodniu (bez daty i bez zapisów sportowca). */
    async copySession(sessionId: string, label: string): Promise<CoachResult<StrengthSessionRow>> {
      const found = await readRows<StrengthSessionRow>("strength_sessions", "id", [sessionId]);
      if (!found.ok) return found;
      const source = found.data[0];
      if (!source) return noAccess;
      const copy = await this.addSession(source.program_id, source.week, label);
      if (!copy.ok) return copy;
      const copied = await copyPrescriptions(source.id, copy.data.id, (p) => ({ repsText: p.reps_text, loadText: p.load_text }));
      return copied.ok ? copy : copied;
    },

    /** Kopia tygodnia (sesje i ćwiczenia, bez zapisów sportowca) z progresją (+powtórzenia, +kg) liczoną w core. */
    async copyWeek(programId: string, fromWeek: number, toWeek: number, progression: ProgressionOptions = {}): Promise<CoachResult<StrengthSessionRow[]>> {
      const sessions = await readRows<StrengthSessionRow>("strength_sessions", "program_id", [programId]);
      if (!sessions.ok) return sessions;
      const created: StrengthSessionRow[] = [];
      for (const source of sessions.data.filter((s) => s.week === fromWeek).sort(byPosition)) {
        const copy = await this.addSession(programId, toWeek, source.label);
        if (!copy.ok) return copy;
        const copied = await copyPrescriptions(source.id, copy.data.id, (p) => progressPrescription({ repsText: p.reps_text, loadText: p.load_text }, progression));
        if (!copied.ok) return copied;
        created.push(copy.data);
      }
      return ok(created);
    },

    // ----- odpowiedź do zapisu sportowca (jedyny zapis w dzienniku) -----
    /** Zapisuje wyłącznie `coach_reply` dziennika ćwiczenia (id dziennika z `load`). Nie zakłada dziennika. */
    setCoachReply(exerciseLogId: string, reply: string): Promise<CoachResult<StrengthExerciseLogRow>> {
      return updateRow<StrengthExerciseLogRow>("strength_exercise_logs", exerciseLogId, { coach_reply: reply });
    },
  };
}

export type CoachStrengthRepo = ReturnType<typeof createCoachStrengthRepo>;

// ----- lista podopiecznych trenera (aktywne linki z uprawnieniem do planu siłowego) -----

export interface StrengthAthleteLink {
  linkId: string;
  athleteId: string;
  /** Imię widoczne dla trenera (z profilu przez `is_linked_with`); pusty tekst, gdy go brak. */
  displayName: string;
  /** Address from the coach's own invitation (`invitedAthleteEmail`); empty when the athlete sent the invitation. */
  email: string;
  /** `strength_write` pozwala układać plan; samo `strength_read` — tylko czytać i odpowiadać. */
  canEditPlan: boolean;
}

/** The athlete's address, known to the coach who typed it. In an athlete's invitation `invited_email` is the coach's own address. */
export const invitedAthleteEmail = (link: { direction?: string | null; invited_email?: string | null }): string =>
  link.direction === "coach_invites_athlete" ? (link.invited_email ?? "") : "";

/**
 * Aktywni podopieczni zalogowanego trenera z uprawnieniem `strength_read` lub `strength_write`.
 * Bez linków (albo bez dostępu) wynik to pusta lista; z profilu trener dostaje tylko imię.
 */
export async function listStrengthAthletes(client: WydolniClient, coachId: string): Promise<CoachResult<StrengthAthleteLink[]>> {
  const db = client as unknown as SupabaseClient;
  const { data, error } = await db
    .from("coach_links")
    .select("id, athlete_id, permissions, direction, invited_email")
    .eq("coach_id", coachId)
    .eq("status", "active")
    .overlaps("permissions", ["strength_read", "strength_write"]);
  if (error) return fromError(error);
  const links = (data ?? []) as { id: string; athlete_id: string; permissions: string[]; direction: string; invited_email: string | null }[];
  if (links.length === 0) return ok([]);
  const { data: profiles, error: profileError } = await db
    .from("linked_profiles")
    .select("id, display_name")
    .in("id", links.map((l) => l.athlete_id));
  if (profileError) return fromError(profileError);
  const names = new Map(((profiles ?? []) as { id: string; display_name: string | null }[]).map((p) => [p.id, p.display_name ?? ""]));
  return ok(
    links
      .map((l) => ({
        linkId: l.id,
        athleteId: l.athlete_id,
        displayName: (names.get(l.athlete_id) ?? "").trim(),
        email: invitedAthleteEmail(l),
        canEditPlan: l.permissions.includes("strength_write"),
      }))
      .sort((a, b) => (a.displayName || a.email).localeCompare(b.displayName || b.email, "pl")),
  );
}

/**
 * Imię trenera, który napisał plan — dla sportowca ("Plan od trenera: Anna"). Czyta wyłącznie `display_name`
 * z widoku `linked_profiles` (aktywne połączenie; bez roku urodzenia, wzrostu i reszty profilu). Brak imienia,
 * cofnięty dostęp, usunięte konto albo błąd odczytu dają `null` — ekran pokazuje wtedy samo „Plan od trenera”.
 */
export async function coachDisplayName(client: WydolniClient, coachId: string): Promise<string | null> {
  try {
    const db = client as unknown as SupabaseClient;
    const { data, error } = await db.from("linked_profiles").select("id, display_name").eq("id", coachId);
    if (error) return null;
    const row = ((data ?? []) as { id: string; display_name: string | null }[]).find((r) => r.id === coachId);
    const name = row?.display_name?.trim();
    return name ? name : null;
  } catch {
    return null;
  }
}
